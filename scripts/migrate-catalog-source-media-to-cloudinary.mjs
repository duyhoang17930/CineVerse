import { readFile } from 'node:fs/promises'
import { Pool } from 'pg'

const maxImageBytes = 50 * 1024 * 1024
const supportedMimeTypes = new Map([
  ['image/avif', 'avif'],
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
])

await loadRootEnv()

if (!process.env.CLOUDINARY_URL) throw new Error('CLOUDINARY_URL is required')
if (process.env.CATALOG_MEDIA_PROVIDER !== 'cloudinary') {
  throw new Error('Set CATALOG_MEDIA_PROVIDER=cloudinary before running this migration')
}

const databaseUrl = makeAdminDatabaseUrl()
const db = new Pool({ connectionString: databaseUrl, max: 4 })
const { v2: cloudinary } = await import('cloudinary')
cloudinary.config({ secure: true })

let complete = 0
let failed = 0

try {
  const { rows } = await db.query(`
    select id, media_kind, source_url, source_page_url
    from catalog.source_media_references
    where media_kind in ('poster', 'landscape', 'cover')
      and cloudinary_url is null
    order by id
  `)

  console.log(`Found ${rows.length} image references without a Cloudinary copy.`)
  let next = 0
  const worker = async () => {
    while (next < rows.length) {
      const row = rows[next++]
      try {
        await migrateOne(row)
        complete++
        if (complete % 25 === 0 || complete + failed === rows.length) {
          console.log(
            `Processed ${complete + failed}/${rows.length} (${complete} uploaded, ${failed} failed).`,
          )
        }
      } catch (error) {
        failed++
        console.error(`Failed ${row.id} (${row.media_kind}): ${safeError(error)}`)
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(4, rows.length) }, worker))
  console.log(`Finished: ${complete} uploaded, ${failed} failed.`)
  if (failed) process.exitCode = 1
} finally {
  await db.end()
}

async function migrateOne(row) {
  const source = new URL(row.source_url)
  if (
    source.protocol !== 'https:' ||
    !['cdn.galaxycine.vn', 'www.galaxycine.vn'].includes(source.hostname) ||
    !source.pathname.startsWith('/media/')
  ) {
    throw new Error('Unexpected source host')
  }

  const response = await fetch(source, {
    headers: {
      'user-agent': 'CineVerse media migration/1.0',
      referer: row.source_page_url,
    },
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error(`Source download returned HTTP ${response.status}`)

  const mimeType = response.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase()
  const format = supportedMimeTypes.get(mimeType)
  if (!format) throw new Error(`Unsupported image content type: ${mimeType ?? 'missing'}`)

  const declaredLength = Number(response.headers.get('content-length'))
  if (Number.isFinite(declaredLength) && declaredLength > maxImageBytes) {
    throw new Error('Image exceeds the 50 MB migration limit')
  }
  const bytes = Buffer.from(await response.arrayBuffer())
  if (bytes.length === 0 || bytes.length > maxImageBytes) {
    throw new Error('Downloaded image is empty or exceeds the 50 MB migration limit')
  }

  const publicId = `catalog/catalog-private/source-references/${row.id}`
  try {
    await uploadImage(bytes, {
      public_id: publicId,
      resource_type: 'image',
      type: 'authenticated',
      format,
      overwrite: false,
      unique_filename: false,
      use_filename: false,
      context: { source_ref_id: row.id, source_url: row.source_url },
    })
  } catch (error) {
    if (!isAlreadyUploaded(error)) throw error
  }

  const cloudinaryUrl = cloudinary.url(publicId, {
    resource_type: 'image',
    type: 'authenticated',
    format,
    secure: true,
    sign_url: true,
    urlAnalytics: false,
  })

  await db.query(
    `update catalog.source_media_references
       set cloudinary_url = $2
     where id = $1 and cloudinary_url is null`,
    [row.id, cloudinaryUrl],
  )
}

function uploadImage(bytes, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) reject(error)
      else if (!result?.secure_url) reject(new Error('Cloudinary returned no secure URL'))
      else resolve(result)
    })
    stream.end(bytes)
  })
}

function isAlreadyUploaded(error) {
  return (
    typeof error === 'object' && error !== null && 'http_code' in error && error.http_code === 409
  )
}

function makeAdminDatabaseUrl() {
  const value = process.env.CATALOG_DATABASE_URL
  const password = process.env.POSTGRES_ADMIN_PASSWORD
  if (!value || !password)
    throw new Error('CATALOG_DATABASE_URL and POSTGRES_ADMIN_PASSWORD are required')
  const url = new URL(value)
  url.username = 'postgres'
  url.password = password
  return url.toString()
}

async function loadRootEnv() {
  const contents = await readFile(new URL('../.env', import.meta.url), 'utf8')
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (!match || process.env[match[1]]) continue
    const value = match[2]
    process.env[match[1]] = value.replace(/^(['"])(.*)\1$/, '$2')
  }
}

function safeError(error) {
  if (error instanceof Error) return error.message.slice(0, 300)
  return 'Unknown migration error'
}
