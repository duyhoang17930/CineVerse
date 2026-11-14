// Moves active retail product images that only exist on the local media volume to Cloudinary.
// For each image: read the bytes from the retail container, verify the recorded SHA-256, upload to
// Cloudinary, record the signed delivery URL in retail.product_images.cloudinary_url, then delete
// the local file. Re-runnable: rows that already have a Cloudinary URL are skipped.
// Usage: node scripts/migrate-retail-images-to-cloudinary.mjs [--apply]
import { createHash } from 'node:crypto'
import { cloudinaryClient, compose, mediaRoot, psql, quote } from './lib/retail-cloudinary.mjs'

const apply = process.argv.includes('--apply')
const rows = psql(
  `select image.id, image.storage_path, image.sha256, image.byte_size, image.rights_reference
   from retail.product_images image
   join retail.products product on product.id = image.product_id
   where image.status = 'active' and image.cloudinary_url is null and product.status <> 'archived'
   order by image.product_id, image.position;`,
)
  .split('\n')
  .filter(Boolean)
  .map((line) => {
    const [id, storagePath, sha256, byteSize, sourceUrl] = line.split('\t')
    return { id, storagePath, sha256, byteSize: Number(byteSize), sourceUrl }
  })
console.log(`${rows.length} active image(s) without a Cloudinary copy.`)
if (!apply) {
  console.log('Dry run. Pass --apply to upload them and remove the local copies.')
  process.exit(0)
}

const { upload } = await cloudinaryClient()
let moved = 0
for (const row of rows) {
  const file = `${mediaRoot}/${row.storagePath}`
  const bytes = compose('retail', ['cat', file], { user: 'node' })
  const hash = createHash('sha256').update(bytes).digest('hex')
  if (hash !== row.sha256 || bytes.byteLength !== row.byteSize)
    throw new Error(`${row.storagePath} does not match its recorded checksum; stopping`)
  const url = await upload(row.storagePath, bytes, { retail_image_id: row.id })
  psql(
    `select set_config('cineverse.reason_code', 'cloudinary_migration', false);
     update retail.product_images set cloudinary_url = ${quote(url)}, updated_at = clock_timestamp()
     where id = '${row.id}' and cloudinary_url is null;`,
  )
  compose('retail', ['rm', '-f', file], { user: 'node' })
  moved++
  if (moved % 10 === 0 || moved === rows.length) console.log(`Moved ${moved}/${rows.length}`)
}
// Drop product folders left empty by the move.
compose('retail', ['sh', '-c', `find "${mediaRoot}/products" -mindepth 1 -type d -empty -delete`], {
  user: 'node',
})
console.log(`Done: ${moved} image(s) now served from Cloudinary; local copies removed.`)
