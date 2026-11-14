// Applies the reviewed Galaxy shop manifest to the local retail service:
//   * downloads each image, verifies the manifest SHA-256 and size, and uploads it to Cloudinary
//     (public ID retail/retail-private/products/<productId>/<imageId>); nothing is written to the
//     local media volume;
//   * inserts retail.product_images rows with the signed Cloudinary URL, rights owner and source URL,
//     and mirrors the first image to the storefront image exactly like the staff console does;
//   * fills an empty product description (never overwrites staff-edited text).
// Idempotent: an image whose SHA-256 is already active on the product is skipped.
// Usage: node scripts/apply-galaxy-retail-media.mjs [--apply] [--manifest db/imports/<file>.json]
import { randomUUID, createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import {
  cloudinaryClient,
  compose,
  extensions,
  psql,
  quote,
  root,
} from './lib/retail-cloudinary.mjs'

const argument = (name) => {
  const index = process.argv.indexOf(name)
  return index > 0 ? process.argv[index + 1] : undefined
}
const manifestPath = argument('--manifest') ?? 'db/imports/galaxy-retail-media-2026-11-14.json'
const apply = process.argv.includes('--apply')
const manifest = JSON.parse(await readFile(new URL(manifestPath, root), 'utf8'))

// Validate the manifest before touching anything.
for (const product of manifest.products) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(product.slug))
    throw new Error(`Invalid slug ${product.slug}`)
  if (product.images.length > 20) throw new Error(`${product.slug} has more than 20 images`)
  for (const image of product.images) {
    if (!/^https:\/\/cdn\.galaxycine\.vn\/\S+$/.test(image.url))
      throw new Error(`Bad URL ${image.url}`)
    if (!extensions[image.contentType]) throw new Error(`Bad content type ${image.contentType}`)
    if (!/^[a-f0-9]{64}$/.test(image.sha256)) throw new Error(`Bad sha256 for ${image.url}`)
  }
}

const plan = []
for (const product of manifest.products) {
  const row = psql(
    `select id, status, description = '' from retail.products where slug = ${quote(product.slug)};`,
  )
  if (!row) throw new Error(`Product ${product.slug} is not in the retail database`)
  const [id, status, emptyDescription] = row.split('\t')
  if (status === 'archived') {
    console.log(`Skip ${product.slug}: archived`)
    continue
  }
  const existing = new Set(
    psql(
      `select sha256 from retail.product_images where product_id = '${id}' and status = 'active';`,
    )
      .split('\n')
      .filter(Boolean),
  )
  const images = product.images.filter((image) => !existing.has(image.sha256))
  const fillDescription = emptyDescription === 't' && Boolean(product.description)
  plan.push({ product, id, images, fillDescription })
  console.log(
    `${product.slug}: ${images.length} new image(s), ${existing.size} already present` +
      (fillDescription ? ', description will be filled' : ''),
  )
}

if (!apply) {
  console.log('\nDry run. Review the manifest and plan, then pass --apply. No changes made.')
  process.exit(0)
}

const { upload } = await cloudinaryClient()
const backup = new URL(`artifacts/galaxy-retail-media-${Date.now()}/`, root)
await mkdir(backup, { recursive: true })
await writeFile(
  new URL('retail-before.sql', backup),
  compose('retail-db', [
    'pg_dump',
    '-U',
    'postgres',
    '-d',
    'cineverse_retail',
    '--no-owner',
    '--no-acl',
  ]),
)

let added = 0
for (const { product, id, images, fillDescription } of plan) {
  const rows = []
  for (const image of images) {
    const response = await fetch(image.url, { signal: AbortSignal.timeout(30_000) })
    if (!response.ok) throw new Error(`${image.url} returned HTTP ${response.status}`)
    const bytes = Buffer.from(await response.arrayBuffer())
    const hash = createHash('sha256').update(bytes).digest('hex')
    if (hash !== image.sha256 || bytes.byteLength !== image.byteSize)
      throw new Error(`${image.url} changed since capture; re-run the capture script and review`)
    const imageId = randomUUID()
    const storagePath = `products/${id}/${imageId}.${extensions[image.contentType]}`
    const cloudinaryUrl = await upload(storagePath, bytes, { retail_image_id: imageId })
    rows.push({ imageId, storagePath, cloudinaryUrl, image })
  }
  const statements = rows.map(
    ({ imageId, storagePath, cloudinaryUrl, image }) =>
      `insert into retail.product_images (id, product_id, storage_path, cloudinary_url, content_type,
         byte_size, sha256, alt_text, position, rights_owner, rights_reference)
       select '${imageId}', '${id}', ${quote(storagePath)}, ${quote(cloudinaryUrl)},
         ${quote(image.contentType)}, ${image.byteSize}, ${quote(image.sha256)}, ${quote(image.altText)},
         least(coalesce((select max(position) + 1 from retail.product_images
                         where product_id = '${id}' and status = 'active'), 0), 999),
         ${quote(manifest.rightsOwner)}, ${quote(product.sourceUrl)};`,
  )
  psql(`begin;
select set_config('cineverse.reason_code', 'galaxy_shop_import', true);
${statements.join('\n')}
with primary_image as (
  select image.storage_path, image.rights_owner, image.rights_reference
  from retail.product_images image
  where image.product_id = '${id}' and image.status = 'active'
  order by image.position, image.created_at, image.id limit 1
)
update retail.products product set
  image_path = primary_image.storage_path,
  rights_owner = primary_image.rights_owner,
  rights_reference = primary_image.rights_reference,
  updated_at = clock_timestamp()
from primary_image
where product.id = '${id}' and (
  product.image_path is distinct from primary_image.storage_path or
  product.rights_owner is distinct from primary_image.rights_owner or
  product.rights_reference is distinct from primary_image.rights_reference);
${fillDescription ? `update retail.products set description = ${quote(product.description)}, updated_at = clock_timestamp() where id = '${id}' and description = '';` : ''}
commit;`)
  added += rows.length
  console.log(
    `Applied ${product.slug}: ${rows.length} image(s)${fillDescription ? ' + description' : ''}`,
  )
}
console.log(
  `\nAdded ${added} image(s). Backup: ${decodeURIComponent(backup.pathname).replace(/^\//, '')}`,
)
