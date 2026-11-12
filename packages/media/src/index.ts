import { createHmac, timingSafeEqual } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, extname, resolve, sep } from 'node:path'

export interface LocalMediaStoreOptions {
  root: string
  publicBaseUrl: string
  signingKey: string
  service: string
  buckets: readonly string[]
}

export interface SignedMediaObject {
  bytes: Buffer
  contentType: string
}

const maxSignedUrlSeconds = 300
const contentTypes: Record<string, string> = {
  '.avif': 'image/avif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
}

export class LocalMediaStore {
  private readonly root: string
  private readonly publicBaseUrl: string
  private readonly signingKey: Buffer
  private readonly service: string
  private readonly buckets: ReadonlySet<string>

  constructor(options: LocalMediaStoreOptions) {
    this.root = resolve(options.root)
    this.publicBaseUrl = options.publicBaseUrl.replace(/\/+$/, '')
    this.signingKey = Buffer.from(options.signingKey)
    this.service = options.service
    this.buckets = new Set(options.buckets)
    if (this.signingKey.length < 32)
      throw new Error('MEDIA_SIGNING_KEY must be at least 32 characters')
  }

  createSignedUrl(
    bucket: string,
    objectPath: string,
    expiresInSeconds = maxSignedUrlSeconds,
  ): string {
    this.assertObject(bucket, objectPath)
    if (
      !Number.isInteger(expiresInSeconds) ||
      expiresInSeconds < 1 ||
      expiresInSeconds > maxSignedUrlSeconds
    ) {
      throw new Error('Media URL lifetime is outside the allowed range')
    }
    const expires = Math.floor(Date.now() / 1000) + expiresInSeconds
    const signature = this.signature(bucket, objectPath, expires)
    const url = new URL(this.service, `${this.publicBaseUrl}/`)
    url.searchParams.set('bucket', bucket)
    url.searchParams.set('path', objectPath)
    url.searchParams.set('expires', String(expires))
    url.searchParams.set('signature', signature)
    return url.toString()
  }

  async writeIfAbsent(bucket: string, objectPath: string, bytes: Buffer): Promise<boolean> {
    const filename = this.filename(bucket, objectPath)
    await mkdir(dirname(filename), { recursive: true })
    try {
      await writeFile(filename, bytes, { flag: 'wx' })
      return true
    } catch (error) {
      if (isAlreadyExists(error)) return false
      throw error
    }
  }

  async readSignedObject(input: {
    bucket: string
    path: string
    expires: string
    signature: string
  }): Promise<SignedMediaObject | null> {
    const expires = Number(input.expires)
    const now = Math.floor(Date.now() / 1000)
    if (
      !Number.isSafeInteger(expires) ||
      expires < now ||
      expires > now + maxSignedUrlSeconds ||
      !this.safeObject(input.bucket, input.path) ||
      !/^[a-f0-9]{64}$/.test(input.signature)
    ) {
      return null
    }
    const expected = Buffer.from(this.signature(input.bucket, input.path, expires), 'hex')
    const supplied = Buffer.from(input.signature, 'hex')
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null

    try {
      const bytes = await readFile(this.filename(input.bucket, input.path))
      const contentType = contentTypes[extname(input.path).toLowerCase()]
      return contentType ? { bytes, contentType } : null
    } catch (error) {
      if (isMissingFile(error)) return null
      throw error
    }
  }

  private signature(bucket: string, objectPath: string, expires: number): string {
    return createHmac('sha256', this.signingKey)
      .update(`${this.service}\n${bucket}\n${objectPath}\n${expires}`)
      .digest('hex')
  }

  private filename(bucket: string, objectPath: string): string {
    this.assertObject(bucket, objectPath)
    const bucketRoot = resolve(this.root, bucket)
    const filename = resolve(bucketRoot, ...objectPath.split('/'))
    if (!filename.startsWith(`${bucketRoot}${sep}`)) throw new Error('Media path is invalid')
    return filename
  }

  private assertObject(bucket: string, objectPath: string): void {
    if (!this.safeObject(bucket, objectPath)) throw new Error('Media object path is invalid')
  }

  private safeObject(bucket: string, objectPath: string): boolean {
    if (!this.buckets.has(bucket) || !objectPath || objectPath.length > 512) return false
    if (objectPath.includes('\\') || objectPath.includes('\0')) return false
    const parts = objectPath.split('/')
    return parts.every((part) => part.length > 0 && part !== '.' && part !== '..')
  }
}

export function readLocalMediaStore(service: string, buckets: readonly string[]): LocalMediaStore {
  const root = process.env.MEDIA_ROOT?.trim()
  const publicBaseUrl = process.env.MEDIA_PUBLIC_BASE_URL?.trim()
  const signingKey = process.env.MEDIA_SIGNING_KEY?.trim()
  if (!root) throw new Error('MEDIA_ROOT is required')
  if (!publicBaseUrl) throw new Error('MEDIA_PUBLIC_BASE_URL is required')
  if (!signingKey) throw new Error('MEDIA_SIGNING_KEY is required')
  let parsed: URL
  try {
    parsed = new URL(publicBaseUrl)
  } catch {
    throw new Error('MEDIA_PUBLIC_BASE_URL must be an absolute HTTP(S) URL')
  }
  if (
    !['http:', 'https:'].includes(parsed.protocol) ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error('MEDIA_PUBLIC_BASE_URL must be an HTTP(S) URL without credentials or query')
  }
  if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
    throw new Error('MEDIA_PUBLIC_BASE_URL must use HTTPS in production')
  }
  return new LocalMediaStore({ root, publicBaseUrl, signingKey, service, buckets })
}

function isAlreadyExists(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'EEXIST'
}

function isMissingFile(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT'
}
