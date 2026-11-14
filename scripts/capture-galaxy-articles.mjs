// Captures the full bodies of the CineVerse blog/review articles whose published body is still a
// reference-only stub ("... The complete article remains on the source page."), from the Galaxy
// Cinema page in each entry's source_reference (galaxycine.vn/movie-blog/<slug>/ or
// /binh-luan-phim/<slug>/). Inline article images are copied to Cloudinary (catalog-private,
// authenticated + signed delivery, like scripts/migrate-catalog-source-media-to-cloudinary.mjs) so
// bodies never hot-link cdn.galaxycine.vn. Reads the target list from the local catalog (read-only)
// and writes db/imports/galaxy-articles-2026-11-14.json only; no database changes.
// Next step: node scripts/generate-galaxy-articles-import.mjs
// Usage: node scripts/capture-galaxy-articles.mjs [--skip-upload]
//   --skip-upload  convert only, keep Galaxy image URLs (draft manifest; the generator rejects it)
//   GALAXY_PAGE_CACHE=<dir>  optional: reuse/keep raw page data there to avoid refetching Galaxy
import { spawnSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = new URL('../', import.meta.url)
const capturedAt = '2026-11-14'
const manifestUrl = new URL(`db/imports/galaxy-articles-${capturedAt}.json`, root)
const site = 'https://www.galaxycine.vn'
const userAgent = 'Mozilla/5.0 (CineVerse content import)'
const delayMs = 700
const skipUpload = process.argv.includes('--skip-upload')
const pageCache = process.env.GALAXY_PAGE_CACHE?.trim() || null
const stubPattern = '(complete .*remains|reference.only|source page)'
const maxImageBytes = 20 * 1024 * 1024
const imageFormats = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/avif', 'avif'],
  ['image/gif', 'gif'],
])

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function loadRootEnv() {
  const contents = await readFile(new URL('.env', root), 'utf8')
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (!match || process.env[match[1]]) continue
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
  }
}

// Latest published version per version group whose body is still the reference-only stub.
const targetsSql = `
select c.slug, c.category, c.title, c.source_reference
from catalog.content_entries c
where c.kind = 'article' and c.status = 'published' and c.category in ('blog', 'reviews')
  and c.body_markdown ~* '${stubPattern}'
  and not exists (select 1 from catalog.content_entries newer
    where newer.version_group_id = c.version_group_id and newer.version > c.version)
order by c.category, c.slug`
const psql = spawnSync(
  'docker',
  ['compose', '-f', 'compose.backend.yml', 'exec', '-T', 'catalog-db', 'psql', '-U', 'postgres',
    '-d', 'cineverse_catalog', '-v', 'ON_ERROR_STOP=1', '-At', '-F', '\t', '-c', targetsSql],
  { cwd: root },
)
if (psql.status !== 0) throw new Error(`catalog-db: ${psql.stderr.toString('utf8').slice(0, 500)}`)
const targets = psql.stdout
  .toString('utf8')
  .split('\n')
  .filter((line) => line.trim())
  .map((line) => {
    const [slug, category, title, sourceUrl] = line.split('\t')
    return { slug, category, title, sourceUrl }
  })
if (!targets.length) throw new Error('No stub articles found; is the catalog database running?')
console.log(`Found ${targets.length} stub articles`)

// Galaxy answers cookieless page requests with a cookie-setting redirect loop; keep a small jar.
const jar = new Map()
async function fetchPage(url) {
  for (let hop = 0; hop < 8; hop++) {
    const cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ')
    const response = await fetch(url, {
      redirect: 'manual',
      headers: { 'user-agent': userAgent, ...(cookie ? { cookie } : {}) },
      signal: AbortSignal.timeout(30_000),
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

async function fetchPostDetail(url) {
  const cacheFile = pageCache && path.join(pageCache, `${new URL(url).pathname.replace(/[^a-z0-9-]+/gi, '_')}.json`)
  if (cacheFile) {
    try {
      return JSON.parse(await readFile(cacheFile, 'utf8'))
    } catch {}
  }
  await sleep(delayMs)
  const response = await fetchPage(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const html = await response.text()
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)
  if (!match) throw new Error('page has no __NEXT_DATA__')
  const detail = JSON.parse(match[1]).props?.pageProps?.postDetail ?? null
  if (cacheFile && detail) {
    await mkdir(pageCache, { recursive: true })
    await writeFile(cacheFile, JSON.stringify(detail))
  }
  return detail
}

// Named HTML entities seen in Galaxy's CKEditor output (same table as capture-galaxy-promotions).
const latin1 =
  'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 ' +
  'acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde ' +
  'Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute ' +
  'Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde ' +
  'auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ' +
  'ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml'
const entities = Object.fromEntries(latin1.split(' ').map((name, index) => [name, String.fromCodePoint(160 + index)]))
Object.assign(entities, {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", OElig: 'Œ', oelig: 'œ', Scaron: 'Š', scaron: 'š',
  Yuml: 'Ÿ', fnof: 'ƒ', circ: 'ˆ', tilde: '˜', ensp: ' ', emsp: ' ', thinsp: ' ', zwnj: '', zwj: '',
  ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', sbquo: '‚', ldquo: '“', rdquo: '”', bdquo: '„',
  dagger: '†', Dagger: '‡', bull: '•', hellip: '…', permil: '‰', prime: '′', Prime: '″', lsaquo: '‹',
  rsaquo: '›', euro: '€', trade: '™', larr: '←', rarr: '→', uarr: '↑', darr: '↓', hearts: '♥', star: '☆',
})
const unknownEntities = new Set()
function decodeEntities(value) {
  return value.replace(/&(#\d+|#x[\da-f]+|[a-z][a-z\d]*);/gi, (all, code) => {
    if (code[0] === '#') {
      return String.fromCodePoint(code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : Number(code.slice(1)))
    }
    if (code in entities) return entities[code]
    unknownEntities.add(code)
    return all
  })
}

const stripTags = (html) =>
  decodeEntities(html.replace(/<!--[\s\S]*?-->/g, '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ''))
    .normalize('NFC')
    .replace(/[ \s]+/g, ' ')
    .replace(/[​﻿]/g, '')
    .trim()

/** Same rule as db/migrations/20261114000011_catalog_cineverse_brand.sql: whole word "Galaxy"
 * (any case) becomes "CineVerse", except inside URLs and email addresses. */
function brand(text) {
  const keep = /(https?:\/\/[^\s<>"')\]]+|[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+)/gu
  let result = ''
  let last = 0
  for (const match of text.matchAll(keep)) {
    result += text.slice(last, match.index).replace(/(?<![\p{L}\p{N}_])galaxy(?![\p{L}\p{N}_])/giu, 'CineVerse') + match[0]
    last = match.index + match[0].length
  }
  return result + text.slice(last).replace(/(?<![\p{L}\p{N}_])galaxy(?![\p{L}\p{N}_])/giu, 'CineVerse')
}

// Bold-only paragraphs are Galaxy's section headings, except source credits.
const credit = /^(tổng hợp|(lược )?dịch (theo|từ)|nguồn\s*:)/iu
// Galaxy booking promos that close many posts ("<Phim> khởi chiếu tại các rạp ... từ 25.09.2026").
const bookingPromo =
  /(khởi chiếu|đang chiếu|ra mắt|công chiếu|trình chiếu|chiêu đãi)[^.]*(rạp|IMAX|Dolby|CineVerse Cine|toàn quốc)|^phim mới\b.*(rạp|chiếu)/iu

/** Galaxy CKEditor HTML -> markdown blocks: "## " headings, paragraphs, "- "/"1. " lists and
 * image placeholders { image: src, alt }. Links keep their text only; inline emphasis is dropped
 * because the CineVerse article page renders paragraphs as plain text. */
function toBlocks(html) {
  const blocks = []
  const source = (html ?? '').replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '')
  const blockPattern = /<(p|ol|ul|div|h[1-6]|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi
  for (const [open, tag, inner] of source.matchAll(blockPattern)) {
    const name = tag.toLowerCase()
    const start = Number(open.match(/^<ol\b[^>]*\bstart="(\d+)"/i)?.[1] ?? 1)
    for (const [img] of inner.matchAll(/<img\b[^>]*>/gi)) {
      const src = img.match(/\bsrc="([^"]+)"/i)?.[1]
      const alt = stripTags(img.match(/\balt="([^"]*)"/i)?.[1] ?? '')
      if (src) blocks.push({ image: decodeEntities(src), alt })
    }
    const withoutImages = inner.replace(/<img\b[^>]*>/gi, '')
    if (name === 'ol' || name === 'ul') {
      const raw = [...withoutImages.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map(([, item]) => item).filter((item) => stripTags(item))
      const items = raw.map(stripTags)
      // Galaxy numbers its sections as one-item bold lists (<ol start="2"><li><b>…</b></li></ol>).
      const boldOnly = raw.length === 1 && !stripTags(raw[0].replace(/<(b|strong)\b[^>]*>[\s\S]*?<\/\1>/gi, ''))
      if (name === 'ol' && boldOnly && items[0].length <= 160) blocks.push({ text: `## ${start}. ${items[0]}` })
      else if (items.length) blocks.push({ text: items.map((item, index) => `${name === 'ol' ? `${start + index}.` : '-'} ${item}`).join('\n') })
      continue
    }
    const text = stripTags(withoutImages)
    if (!text) continue
    const unbolded = stripTags(withoutImages.replace(/<(b|strong)\b[^>]*>[\s\S]*?<\/\1>/gi, ''))
    const heading = /^h[1-6]$/.test(name) || (!unbolded && text.length <= 160 && !credit.test(text))
    blocks.push(heading ? { text: `## ${text.replace(/^#+\s*/, '')}` } : { text })
  }
  return blocks
}

let cloudinary = null
if (!skipUpload) {
  await loadRootEnv()
  if (!process.env.CLOUDINARY_URL?.trim()) throw new Error('CLOUDINARY_URL is required in .env')
  ;({ v2: cloudinary } = await import('cloudinary'))
  cloudinary.config({ secure: true })
}

// Images uploaded by an earlier run (same Galaxy source -> same public ID) are reused, not refetched.
const previousUploads = new Map()
try {
  const previous = JSON.parse(await readFile(manifestUrl, 'utf8'))
  for (const image of (previous.articles ?? []).flatMap((article) => article.images)) {
    if (image.publicId && image.url?.startsWith('https://res.cloudinary.com/')) previousUploads.set(image.sourceUrl, image)
  }
} catch {}

const galaxyImageUrl = (src) => {
  const source = new URL(src, 'https://cdn.galaxycine.vn/')
  if (source.protocol !== 'https:' || !['cdn.galaxycine.vn', 'www.galaxycine.vn'].includes(source.hostname) || !source.pathname.startsWith('/media/')) {
    throw new Error(`unexpected image source ${source.href}`)
  }
  source.hostname = 'cdn.galaxycine.vn'
  return source
}

/** Downloads one Galaxy image and stores it in Cloudinary under a stable public ID. Returns null
 * when Galaxy itself no longer serves the image (HTTP 404/410: broken on the source page too). */
async function copyImage(src, article, pageUrl) {
  const source = galaxyImageUrl(src)
  if (skipUpload) return { sourceUrl: source.href, url: source.href }
  if (previousUploads.has(source.href)) return previousUploads.get(source.href)
  await sleep(300)
  const response = await fetch(source, { headers: { 'user-agent': userAgent, referer: pageUrl }, signal: AbortSignal.timeout(30_000) })
  if (response.status === 404 || response.status === 410) return null
  if (!response.ok) throw new Error(`image ${source.href} returned HTTP ${response.status}`)
  const contentType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()
  const format = imageFormats.get(contentType)
  if (!format) throw new Error(`image ${source.href} has unsupported type ${contentType}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (!bytes.length || bytes.length > maxImageBytes) throw new Error(`image ${source.href} is empty or too large`)
  const name = path.posix.basename(source.pathname).replace(/\.[a-z0-9]+$/i, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-')
  const publicId = `catalog/catalog-private/articles/${article.slug}/${name}`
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
          context: { source_url: source.href, source_page_url: pageUrl },
        },
        (error, result) => (error ? reject(error) : result?.secure_url ? resolve(result) : reject(new Error('Cloudinary returned no secure URL'))),
      )
      stream.end(bytes)
    })
  } catch (error) {
    // 409: an earlier, interrupted run already uploaded this exact public ID.
    if (!(typeof error === 'object' && error !== null && error.http_code === 409)) throw error
  }
  const url = cloudinary.url(publicId, {
    resource_type: 'image', type: 'authenticated', format, secure: true, sign_url: true, urlAnalytics: false,
  })
  return { sourceUrl: source.href, url, publicId, contentType, byteSize: bytes.length }
}

const articles = []
const missing = []
for (const target of targets) {
  const { slug, category, sourceUrl } = target
  if (!/^https:\/\/www\.galaxycine\.vn\/(movie-blog|binh-luan-phim)\/[a-z0-9-]+\/?$/.test(sourceUrl ?? '')) {
    missing.push({ slug, category, sourceUrl, reason: 'source_reference is not a Galaxy article URL' })
    continue
  }
  let detail
  try {
    detail = await fetchPostDetail(sourceUrl)
  } catch (error) {
    missing.push({ slug, category, sourceUrl, reason: `fetch failed: ${error.message}` })
    continue
  }
  if (!detail?.description) {
    missing.push({ slug, category, sourceUrl, reason: 'no article body (postDetail.description) on page' })
    continue
  }
  const blocks = toBlocks(detail.description)
  // Drop closing booking promos (and blank tails) after the article's last real paragraph.
  const droppedTrailing = []
  for (let scanned = 0, index = blocks.length - 1; index >= 0 && scanned < 4; index--) {
    const block = blocks[index]
    if (block.image) break
    scanned++
    // The promo must be the paragraph's lead sentence (news such as "... sẽ ghi hình tại ... và
    // ra mắt tại các rạp ... 2028" is article content, not a booking line).
    if (bookingPromo.test(brand(block.text).split(/[.!?…]\s/)[0])) {
      droppedTrailing.unshift(brand(block.text))
      blocks.splice(index, 1)
    }
  }
  const title = brand(target.title)
  const images = []
  const brokenImages = []
  const parts = []
  try {
    for (const block of blocks) {
      if (block.text) {
        parts.push(brand(block.text))
        continue
      }
      let image = images.find((item) => item.sourceUrl === galaxyImageUrl(block.image).href)
      if (!image) {
        image = await copyImage(block.image, target, sourceUrl)
        if (!image) {
          brokenImages.push(galaxyImageUrl(block.image).href)
          continue
        }
        images.push(image)
      }
      const alt = brand(block.alt || `${title} - ảnh ${images.indexOf(image) + 1}`).replace(/[[\]]/g, '')
      parts.push(`![${alt}](${image.url})`)
    }
  } catch (error) {
    missing.push({ slug, category, sourceUrl, reason: `image copy failed: ${error.message}` })
    continue
  }
  const bodyMarkdown = parts.join('\n\n').trim()
  const textLength = parts.filter((part) => !part.startsWith('![')).join(' ').length
  if (textLength < 400) {
    missing.push({ slug, category, sourceUrl, reason: `article body too short after conversion (${textLength} chars)` })
    continue
  }
  const summary =
    brand(stripTags(detail.shortDescription ?? '') || decodeEntities(detail.seo?.description ?? '').trim()) ||
    parts.find((part) => !part.startsWith('#') && !part.startsWith('![') && part.length >= 40)
  articles.push({
    slug,
    category,
    galaxySlug: detail.slug,
    galaxyId: detail.id,
    galaxyType: detail.type,
    sourceUrl,
    title,
    galaxyTitle: detail.name.normalize('NFC').trim(),
    summary: summary.replace(/\s+/g, ' ').trim().slice(0, 1000),
    bodyMarkdown,
    droppedTrailing,
    images,
    brokenImages,
  })
  console.log(`${slug}: ${bodyMarkdown.length} chars, ${images.length} images${brokenImages.length ? ` (${brokenImages.length} broken on Galaxy, omitted)` : ''}, dropped ${droppedTrailing.length} promo lines`)
}
if (unknownEntities.size) throw new Error(`Unknown HTML entities: ${[...unknownEntities].join(', ')}`)

await writeFile(
  manifestUrl,
  JSON.stringify(
    {
      source: 'Galaxy Cinema articles (galaxycine.vn/movie-blog/<slug>, galaxycine.vn/binh-luan-phim/<slug>)',
      capturedAt,
      draft: skipUpload,
      method:
        'Targets are the latest published CineVerse blog/reviews article versions whose body matches the ' +
        `reference-only stub (/${stubPattern}/i); each source_reference page was fetched once, ~700 ms apart, ` +
        'and its public page data (__NEXT_DATA__ props.pageProps.postDetail) converted from CKEditor HTML to ' +
        'markdown. Inline images were copied to Cloudinary (catalog/catalog-private/articles/<slug>/, ' +
        'authenticated, signed delivery URLs).',
      rightsOwner: 'Galaxy Cinema',
      rightsNote: 'Article text and images are reference-only Galaxy Cinema material (source_owner Galaxy Cinema).',
      limitations: [
        'Bold-only paragraphs are rendered as "## " headings; links keep their text only and inline bold/italic is dropped.',
        'Closing booking promos (e.g. "... khởi chiếu tại các rạp ... từ <date>") are removed; see droppedTrailing per article.',
        'The whole word "Galaxy" is replaced with "CineVerse" outside URLs and email addresses, as in 20261114000011_catalog_cineverse_brand.sql.',
        'Titles are kept from the current CineVerse entry; summary is Galaxy\'s short description.',
        'Inline images that Galaxy itself no longer serves (HTTP 404/410, broken on the source page too) are omitted; see brokenImages per article.',
      ],
      articles,
      missing,
    },
    null,
    2,
  ) + '\n',
)
console.log(
  `Wrote ${articles.length} articles (${missing.length} missing, ${articles.reduce((sum, a) => sum + a.images.length, 0)} images) to ${decodeURIComponent(manifestUrl.pathname).replace(/^\//, '')}`,
)
