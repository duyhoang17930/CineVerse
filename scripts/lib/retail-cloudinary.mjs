// Shared helpers for retail image scripts: root .env loading, docker-compose exec, and Cloudinary
// upload using the same public-ID layout as @cineverse/media's CloudinaryMediaStore
// (`retail/retail-private/<storage path without extension>`, authenticated + signed delivery).
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'

export const root = new URL('../../', import.meta.url)
export const mediaRoot = '/var/lib/cineverse/media/retail-private'
export const extensions = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
}

export async function loadRootEnv() {
  const contents = await readFile(new URL('.env', root), 'utf8')
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (!match || process.env[match[1]]) continue
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
  }
}

export function compose(service, command, { input, user } = {}) {
  const args = ['compose', '-f', 'compose.backend.yml', 'exec', '-T']
  if (user) args.push('-u', user)
  const result = spawnSync('docker', [...args, service, ...command], {
    cwd: root,
    input,
    maxBuffer: 256 * 1024 * 1024,
  })
  if (result.status !== 0)
    throw new Error(`${service}: ${result.stderr.toString('utf8').slice(0, 500)}`)
  return result.stdout
}

export const quote = (value) =>
  value == null ? 'null' : `'${String(value).replaceAll("'", "''")}'`

export function psql(sql) {
  return compose(
    'retail-db',
    [
      'psql',
      '-U',
      'postgres',
      '-d',
      'cineverse_retail',
      '-v',
      'ON_ERROR_STOP=1',
      '-At',
      '-F',
      '\t',
    ],
    { input: sql },
  )
    .toString('utf8')
    .trim()
}

export async function cloudinaryClient() {
  await loadRootEnv()
  if (!process.env.CLOUDINARY_URL?.trim()) throw new Error('CLOUDINARY_URL is required in .env')
  const { v2: cloudinary } = await import('cloudinary')
  cloudinary.config({ secure: true })

  /** Uploads (or finds the existing upload) and returns the signed delivery URL. */
  async function upload(storagePath, bytes, context) {
    const match = storagePath.match(
      /^(products\/[a-f0-9-]{36}\/[a-f0-9-]{36})\.(jpg|png|webp|avif)$/,
    )
    if (!match) throw new Error(`Unexpected storage path ${storagePath}`)
    const [, key, format] = match
    const publicId = `retail/retail-private/${key}`
    try {
      await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            public_id: publicId,
            resource_type: 'image',
            type: 'authenticated',
            format,
            overwrite: false,
            unique_filename: false,
            use_filename: false,
            context,
          },
          (error, result) => {
            if (error) reject(error)
            else if (!result?.secure_url) reject(new Error('Cloudinary returned no secure URL'))
            else resolve(result)
          },
        )
        stream.end(bytes)
      })
    } catch (error) {
      // 409: an earlier, interrupted run already uploaded this exact public ID.
      if (!(typeof error === 'object' && error !== null && error.http_code === 409)) throw error
    }
    return cloudinary.url(publicId, {
      resource_type: 'image',
      type: 'authenticated',
      format,
      secure: true,
      sign_url: true,
      urlAnalytics: false,
    })
  }
  return { upload }
}
