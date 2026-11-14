// Captures Galaxy Cinema promotion pages (galaxycine.vn/khuyen-mai/<slug>) into a reviewed manifest.
// Writes db/imports/galaxy-promotions-2026-11-14.json only. No database access.
// Usage: node scripts/capture-galaxy-promotions.mjs
//
// Galaxy's /khuyen-mai/ listing only shows the ten newest posts, and its JSON API needs a private
// client id, so promotions are discovered from the listing, from /khuyen-mai/ links in the public
// page data of the home page, every cinema page, the premium/U22/sale pages and each promotion page,
// and from the Internet Archive URL index (web.archive.org CDX) of galaxycine.vn/khuyen-mai/* pages
// archived since 2024. Every candidate is then read live from Galaxy; stale ones are excluded.
import { readFile, writeFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const capturedAt = '2026-11-14'
const manifestUrl = new URL(`db/imports/galaxy-promotions-${capturedAt}.json`, root)
const site = 'https://www.galaxycine.vn'
const userAgent = 'Mozilla/5.0 (CineVerse content import)'
const delayMs = 700

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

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
  await sleep(delayMs)
  const response = await fetchPage(url)
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`)
  const html = await response.text()
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)
  if (!match) throw new Error(`${url} has no __NEXT_DATA__`)
  return { raw: match[1], pageProps: JSON.parse(match[1]).props.pageProps }
}

// Named HTML entities seen in Galaxy's CKEditor output: the full Latin-1 set (Vietnamese vowels
// such as &aacute; &ocirc;) plus Latin Extended and typographic punctuation.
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

/** Galaxy CKEditor HTML -> plain text paragraphs ("• " list items). The CineVerse promotion page
 * renders body_markdown as plain paragraphs, so no inline markdown markers are emitted. */
function toPlainText(html) {
  const text = decodeEntities(
    (html ?? '')
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<img[^>]*>/gi, '')
      .replace(/<li[^>]*>/gi, '\n• ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/?(p|div|h\d|ul|ol|table|tr|blockquote|section)[^>]*>/gi, '\n\n')
      .replace(/<\/t[dh]>/gi, ' | ')
      .replace(/<[^>]+>/g, ''),
  )
  return text
    .normalize('NFC')
    .replace(/ /g, ' ')
    .replace(/[​﻿]/g, '')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').replace(/\s*\|\s*$/, '').trim().replace(/^• [-–•*]\s*/, '• ').replace(/^[-–*]\s+/, '• '))
    // Galaxy editors sometimes type markdown bold markers; button labels carry no content.
    .map((line) => line.replace(/\*\*/g, '').trim())
    .filter((line) => !/^(mua|đặt vé|xem|đăng ký) ngay!?$/iu.test(line))
    .filter((line) => line !== '•')
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    // Keep bullet lists tight instead of one paragraph per item.
    .replace(/(^• .*)\n\n(?=• )/gm, '$1\n')
    .replace(/(^• .*)\n\n(?=• )/gm, '$1\n')
    .trim()
}

const promoLink = /(?:https:\/\/www\.galaxycine\.vn)?\/khuyen-mai\/([a-z0-9][a-z0-9-]*)\/?(?=["'\s?#\\<])/g
const linksIn = (raw) => [...raw.matchAll(promoLink)].map(([, slug]) => slug)

// Seed pages: listing, home banners, cinema pages (from the reviewed cinema manifest) and specials.
const cinemaManifest = JSON.parse(await readFile(new URL('db/imports/galaxy-cinema-media-2026-11-14.json', root), 'utf8'))
const seedPages = [
  `${site}/khuyen-mai/`,
  `${site}/`,
  `${site}/u22/`,
  `${site}/sale-and-service/`,
  `${site}/rap-gia-ve/premium-hall/`,
  ...cinemaManifest.venues.flatMap((venue) => [venue.sourceUrl, venue.premiumSourceUrl]).filter(Boolean),
]
const discovered = new Map() // slug -> first page that linked it
const listingOrder = []
for (const page of [...new Set(seedPages)]) {
  try {
    const { raw, pageProps } = await fetchNextData(page)
    if (page.endsWith('/khuyen-mai/')) {
      listingOrder.push(...(pageProps.dataPromotion ?? []).map((item) => item.slug))
      for (const slug of listingOrder) if (!discovered.has(slug)) discovered.set(slug, page)
    }
    for (const slug of linksIn(raw)) if (!discovered.has(slug)) discovered.set(slug, page)
  } catch (error) {
    console.warn(`Seed ${page} skipped: ${error.message}`)
  }
}
console.log(`Discovered ${discovered.size} promotion links from ${seedPages.length} seed pages`)
{
  const cdx =
    'https://web.archive.org/cdx/search/cdx?url=galaxycine.vn/khuyen-mai/*&output=json&fl=original&collapse=urlkey&from=2024&limit=2000'
  const response = await fetch(cdx, { headers: { 'user-agent': userAgent }, signal: AbortSignal.timeout(90_000) })
  if (!response.ok) throw new Error(`Archive index returned HTTP ${response.status}`)
  let added = 0
  for (const [original] of (await response.json()).slice(1)) {
    const slug = original.match(/\/khuyen-mai\/([A-Za-z0-9-]+)/)?.[1]?.toLowerCase()
    if (slug && !discovered.has(slug)) {
      discovered.set(slug, 'web.archive.org CDX index')
      added++
    }
  }
  console.log(`Archive index added ${added} more candidates`)
}

const datePattern = /(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(20\d{2})/g
/** Latest dd/mm/yyyy date the text gives as an end ("đến", "hết", "-" range). */
function endDateOf(text) {
  const ends = []
  for (const match of text.matchAll(datePattern)) {
    const before = text.slice(Math.max(0, match.index - 24), match.index).toLowerCase()
    if (!/(đến|hết|tới|[-–~]\s*(ngày\s*)?$)/u.test(before)) continue
    const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])]
    if (month < 1 || month > 12 || day < 1 || day > 31) continue
    ends.push({ iso: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, phrase: text.slice(Math.max(0, match.index - 24), match.index + match[0].length).trim() })
  }
  ends.sort((a, b) => a.iso.localeCompare(b.iso))
  return ends.at(-1) ?? null
}
const nextDay = (iso) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

// Galaxy lists a couple of notices (rating rules, online purchase terms) among promotions.
const notPromotion = new Set([
  'tie-chi-phan-loai-phim-theo-lua-tuoi-cap-nhat-moi-tu-cuc-dien-anh',
  'quy-dinh-giao-dich-truc-tuyen-tai-galaxy-cinema',
])

const promotions = []
const excluded = []
const queue = [...discovered.keys()]
const seen = new Set(queue)
while (queue.length) {
  const galaxySlug = queue.shift()
  const sourceUrl = `${site}/khuyen-mai/${galaxySlug}/`
  let pageData
  try {
    pageData = await fetchNextData(sourceUrl)
  } catch (error) {
    excluded.push({ galaxySlug, sourceUrl, reason: `fetch failed: ${error.message}` })
    continue
  }
  for (const slug of linksIn(pageData.raw)) if (!seen.has(slug)) { seen.add(slug); queue.push(slug); discovered.set(slug, sourceUrl) }
  const detail = pageData.pageProps.promotionDetail
  if (!detail?.name || !detail.description) {
    excluded.push({ galaxySlug, sourceUrl, reason: 'no promotion detail on page' })
    continue
  }
  if (notPromotion.has(galaxySlug)) {
    excluded.push({ galaxySlug, sourceUrl, title: detail.name, reason: 'notice/policy post, not an offer' })
    continue
  }
  const body = toPlainText(detail.description)
  const end = endDateOf(body)
  const validUntil = end ? `${nextDay(end.iso)}T00:00:00+07:00` : null
  if (validUntil && Date.parse(validUntil) <= Date.parse(`${capturedAt}T00:00:00+07:00`)) {
    excluded.push({ galaxySlug, sourceUrl, title: detail.name, reason: `expired (${end.phrase})` })
    continue
  }
  // Galaxy gives no publish date; its image paths carry the upload date (/media/YYYY/M/D/).
  const uploaded = [detail.imagePortrait, detail.imageLandscape]
    .map((url) => url?.match(/\/media\/(20\d{2})\/(\d{1,2})\/(\d{1,2})\//))
    .filter(Boolean)
    .map(([, y, m, d]) => `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`)
    .sort()
    .at(-1) ?? null
  const years = [...`${detail.name} ${body}`.matchAll(/\b(20[12]\d)\b/g)].map(([, year]) => Number(year))
  const latestYear = years.length ? Math.max(...years) : null
  const captureYear = Number(capturedAt.slice(0, 4))
  const staleBefore = new Date(Date.parse(`${capturedAt}T00:00:00Z`) - 183 * 86_400_000).toISOString().slice(0, 10)
  if (!validUntil && latestYear && latestYear < captureYear) {
    excluded.push({ galaxySlug, sourceUrl, title: detail.name, reason: `stale (no end date, latest year mentioned ${latestYear})` })
    continue
  }
  // Pages Galaxy still links from its live site are current; archive-only finds must be recent.
  const liveLinked = discovered.get(galaxySlug) !== 'web.archive.org CDX index'
  if (!validUntil && !liveLinked && (!uploaded || uploaded < staleBefore)) {
    excluded.push({ galaxySlug, sourceUrl, title: detail.name, reason: `stale (no end date, images uploaded ${uploaded ?? 'unknown'})` })
    continue
  }
  const images = []
  for (const [kind, url] of [['cover', detail.imagePortrait], ['landscape', detail.imageLandscape]]) {
    if (!url) continue
    if (!/^https:\/\/cdn\.galaxycine\.vn\/media\/\S+$/.test(url)) throw new Error(`Unexpected image host: ${url}`)
    await sleep(300)
    const response = await fetch(url, { headers: { 'user-agent': userAgent, referer: sourceUrl } })
    const contentType = response.headers.get('content-type')?.split(';')[0]
    const byteSize = (await response.arrayBuffer()).byteLength
    if (!response.ok || !/^image\/(jpeg|png|webp|avif)$/.test(contentType ?? '') || !byteSize) {
      console.warn(`${galaxySlug}: ${kind} image unusable (${response.status} ${contentType})`)
      continue
    }
    images.push({ kind, url, contentType, byteSize })
  }
  const firstParagraph = body.split('\n\n').find((part) => part.length >= 20 && !part.startsWith('• ')) ?? body
  promotions.push({
    galaxySlug,
    galaxyId: detail.id,
    sourceUrl,
    discoveredFrom: discovered.get(galaxySlug),
    onListing: listingOrder.includes(galaxySlug),
    title: detail.name.normalize('NFC').replace(/\s+/g, ' ').trim(),
    seoDescription: detail.seoData?.pageDescriptionMeta ? decodeEntities(detail.seoData.pageDescriptionMeta).trim() : null,
    summary: firstParagraph.replace(/\s+/g, ' ').slice(0, 300),
    validUntil,
    validUntilBasis: end?.phrase ?? null,
    imagesUploaded: uploaded,
    body,
    images,
  })
  console.log(`${galaxySlug}: ${body.length} chars, ${images.length} images, until ${validUntil ?? '-'}`)
}
if (unknownEntities.size) throw new Error(`Unknown HTML entities: ${[...unknownEntities].join(', ')}`)

await writeFile(
  manifestUrl,
  JSON.stringify(
    {
      source: 'Galaxy Cinema promotions (galaxycine.vn/khuyen-mai/<slug>)',
      capturedAt,
      method:
        'Public page data (__NEXT_DATA__ props.pageProps.promotionDetail) fetched once per page, ~700 ms apart. ' +
        'Promotions were discovered from /khuyen-mai/ links on the listing, home page, U22, sale-and-service, ' +
        'premium-hall and all cinema pages, and on each promotion page. Bodies are Galaxy HTML converted to plain text.',
      rightsOwner: 'Galaxy Cinema',
      rightsNote: 'Text and images are reference-only Galaxy Cinema material (rights_status reference_only).',
      limitations: [
        'Galaxy publishes no structured validity dates; validUntil is the day after the latest end date written in the body text (validUntilBasis), Vietnam time, and is null when the body states none.',
        'Galaxy hides older promotions from its listing; hidden ones were found via public page links and the Internet Archive URL index, then read live from Galaxy.',
        'Promotions whose stated end date has passed are excluded. Without an end date, a promotion is excluded when the latest year it mentions is before the capture year or, for candidates found only via the archive index, its images were uploaded more than 6 months before capture (imagesUploaded).',
        'Promotion terms (prices, partner vouchers) belong to Galaxy Cinema and its partners and may change.',
      ],
      promotions,
      excluded,
    },
    null,
    2,
  ) + '\n',
)
console.log(`Wrote ${promotions.length} promotions (${excluded.length} excluded) to ${decodeURIComponent(manifestUrl.pathname).replace(/^\//, '')}`)
