// Captures Galaxy Cinema shop product images and descriptions for the 24 seeded retail products.
// Writes a reviewed manifest only (URLs, SHA-256, sizes, plain-text descriptions). No database access.
// Usage: node scripts/capture-galaxy-retail-media.mjs
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const capturedAt = new Date().toISOString().slice(0, 10)
const manifestUrl = new URL(`db/imports/galaxy-retail-media-${capturedAt}.json`, root)
const site = 'https://www.galaxycine.vn'
const categories = ['movie-verse', 'fan-wibu', 'inner-child', 'yolo', 'he-da-sac']
const maxBytes = 5 * 1024 * 1024 // retail.product_images.byte_size limit
const maxImages = 20 // staff image limit per product
const userAgent = 'Mozilla/5.0 (CineVerse content import)'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const normalize = (value) => value.normalize('NFC').replace(/\s+/g, ' ').trim()

// Galaxy answers cookieless page requests with a cookie-setting redirect loop; keep a small jar.
const jar = new Map()
async function fetchPage(url) {
  for (let hop = 0; hop < 8; hop++) {
    const cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ')
    const response = await fetch(url, {
      redirect: 'manual',
      headers: { 'user-agent': userAgent, ...(cookie ? { cookie } : {}) },
    })
    for (const line of response.headers.getSetCookie()) {
      const [pair] = line.split(';')
      const at = pair.indexOf('=')
      if (at > 0) jar.set(pair.slice(0, at).trim(), pair.slice(at + 1).trim())
    }
    const location = response.headers.get('location')
    if (response.status < 300 || response.status >= 400 || !location) return response
    url = new URL(location, url).href
  }
  throw new Error(`${url} redirected too many times`)
}

async function fetchNextData(url) {
  const response = await fetchPage(url)
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`)
  const html = await response.text()
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)
  if (!match) throw new Error(`${url} has no __NEXT_DATA__`)
  return JSON.parse(match[1]).props.pageProps
}

function contentTypeOf(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg'
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return 'image/png'
  if (
    bytes.subarray(0, 4).toString('latin1') === 'RIFF' &&
    bytes.subarray(8, 12).toString('latin1') === 'WEBP'
  )
    return 'image/webp'
  if (bytes.subarray(4, 12).toString('latin1') === 'ftypavif') return 'image/avif'
  return null
}

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
/** Galaxy HTML -> plain text. Drops Galaxy's own store terms (pickup, refunds, call center). */
function describe(html) {
  const product = (html ?? '').split(/<h\d[^>]*>\s*TERMS\s*&(?:amp;)?\s*CONDITION/i)[0]
  return (
    product
      .replace(/<li[^>]*>/gi, '\n• ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|h\d|ul|ol)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&(#\d+|#x[\da-f]+|\w+);/gi, (all, code) =>
        code[0] === '#'
          ? String.fromCodePoint(
              code[1] === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1)),
            )
          : (entities[code.toLowerCase()] ?? all),
      )
      .split('\n')
      .map((line) =>
        line
          .replace(/[ \t]+/g, ' ')
          .trim()
          .replace(/^• [-–•]\s*/, '• '),
      )
      // Social hashtag lines (#GalaxyCinema …) are marketing for the source shop, not product facts.
      .filter((line) => !/^(#[\p{L}\p{N}_]+\s*)+$/u.test(line))
      .filter((line, index, lines) => line || (lines[index - 1] && index < lines.length - 1))
      .join('\n')
      .replace(/(^• .*)\n\n(?=• )/gm, '$1\n')
      .replace(/(^• .*)\n\n(?=• )/gm, '$1\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, 4000)
  )
}

// Our seeded products (slug -> title) come from the UI fixture captured from the same shop.
const fixture = await readFile(new URL('src/fixtures/merchandise.ts', root), 'utf8')
const ours = [...fixture.matchAll(/id: '([^']+)',\s*category: '[^']+',\s*title:\s*'([^']+)'/g)].map(
  ([, slug, title]) => ({ slug, title: normalize(title) }),
)
if (ours.length !== 24) throw new Error(`Expected 24 fixture products, found ${ours.length}`)

const listed = []
for (const category of categories) {
  const page = await fetchNextData(`${site}/product-category/${category}/`)
  for (const product of page.products ?? []) listed.push({ category, ...product })
  await sleep(800)
}

const products = []
for (const own of ours) {
  const match = listed.find((product) => normalize(product.name) === own.title)
  if (!match) throw new Error(`No Galaxy shop product named "${own.title}"`)
  const detail = (await fetchNextData(match.url)).productDetail
  await sleep(800)
  const urls = [...new Set([detail.image, ...(detail.gallery ?? [])].filter(Boolean))].slice(
    0,
    maxImages,
  )
  const images = []
  for (const [position, url] of urls.entries()) {
    if (!/^https:\/\/cdn\.galaxycine\.vn\/\S+$/.test(url))
      throw new Error(`Unexpected image host: ${url}`)
    const response = await fetch(url, { headers: { 'user-agent': userAgent } })
    if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`)
    const bytes = Buffer.from(await response.arrayBuffer())
    const contentType = contentTypeOf(bytes)
    if (!contentType) throw new Error(`${url} is not a supported image type`)
    if (bytes.byteLength > maxBytes) {
      console.warn(`Skipped ${url}: ${bytes.byteLength} bytes is over the 5 MB limit`)
      continue
    }
    images.push({
      position,
      url,
      contentType,
      byteSize: bytes.byteLength,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      altText:
        position === 0
          ? own.title.slice(0, 300)
          : `${own.title} - ảnh ${position + 1}`.slice(0, 300),
    })
    await sleep(300)
  }
  if (!images.length) throw new Error(`No usable images for ${own.slug}`)
  products.push({
    slug: own.slug,
    title: own.title,
    galaxyId: match.id,
    galaxyCategory: match.category,
    sourceUrl: match.url,
    galaxyPrice: match.price,
    description: describe(detail.description),
    images,
  })
  console.log(`${own.slug}: ${images.length} images`)
}

await writeFile(
  manifestUrl,
  JSON.stringify(
    {
      source: 'Galaxy Cinema shop (galaxycine.vn/product-category/*)',
      capturedAt,
      rightsOwner: 'Galaxy Cinema',
      rightsNote:
        'Reference-only media from the Galaxy Cinema shop for the matching seeded products. ' +
        'Confirm the licence before production use.',
      products,
    },
    null,
    2,
  ) + '\n',
)
console.log(`Wrote ${decodeURIComponent(manifestUrl.pathname).replace(/^\//, '')}`)
