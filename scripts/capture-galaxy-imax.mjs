// Captures Galaxy Cinema's IMAX movie list (the same public API its /phim-imax/ page calls) and the
// descriptive IMAX copy on that page, and records which titles already exist in the local catalog
// (read-only query). Writes a reviewed manifest; no database changes.
// Next step: generate-galaxy-imax-import.mjs.
// Usage: node scripts/capture-galaxy-imax.mjs
import { spawnSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const capturedAt = new Date().toISOString().slice(0, 10)
const site = 'https://www.galaxycine.vn'
const pageUrl = `${site}/phim-imax/`
const apiUrl = `${site}/api/v2/mobile/movies/movie-imax`
const userAgent = 'Mozilla/5.0 (CineVerse content import)'
// Public client id that galaxycine.vn's own web bundle sends with every API request.
const apiHeaders = { clientid: '3da4eba4-94dd-4e74-bc25-38e89a01fe07', platform: 'website' }

function catalogQuery(sql) {
  const result = spawnSync(
    'docker',
    ['compose', '-f', 'compose.backend.yml', 'exec', '-T', 'catalog-db', 'psql', '-U', 'postgres',
      '-d', 'cineverse_catalog', '-At', '-F', '\t', '-c', sql],
    { cwd: root },
  )
  if (result.status !== 0) throw new Error(`Catalog query failed: ${result.stderr.toString('utf8')}`)
  return result.stdout.toString('utf8').split('\n').map((line) => line.trim()).filter(Boolean)
}

// Galaxy answers cookieless requests with a cookie-setting redirect loop; keep a small jar.
const jar = new Map()
async function fetchPage(url, headers = {}) {
  for (let hop = 0; hop < 8; hop++) {
    const cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ')
    const response = await fetch(url, {
      redirect: 'manual',
      headers: { 'user-agent': userAgent, ...headers, ...(cookie ? { cookie } : {}) },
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

const accents = { acute: '́', grave: '̀', circ: '̂', tilde: '̃', uml: '̈', ring: '̊', cedil: '̧' }
const named = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', middot: '·', bull: '•',
  times: '×', copy: '©', reg: '®', trade: '™', deg: '°',
}
const unknownEntities = new Set()
function decode(text) {
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&([A-Za-z])(acute|grave|circ|tilde|uml|ring|cedil|caron);/g, (_, letter, accent) =>
      (letter + accents[accent]).normalize('NFC'),
    )
    .replace(/&([A-Za-z]+);/g, (all, name) => {
      if (name in named) return named[name]
      unknownEntities.add(name)
      return all
    })
    .normalize('NFC')
}
const clean = (html) =>
  decode(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim()

// Galaxy's page copy is a list of <p>; a paragraph that is only bold text is a section heading.
function pageCopyToMarkdown(html) {
  const blocks = []
  for (const [, inner] of html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    const text = clean(inner)
    if (!text) continue
    const boldOnly = /^(?:<[^>]+>|\s)*<(b|strong)>[\s\S]*<\/\1>(?:<[^>]+>|\s)*$/i.test(inner.trim())
    // Drop the "look up IMAX prices HERE" call-to-action; its link points back into Galaxy's site.
    const body = text.replace(/\s*Quý khách có thể tra cứu thông tin giá vé IMAX tại ĐÂY\.?$/i, '')
    if (body) blocks.push(boldOnly ? `## ${body}` : body)
  }
  return blocks.join('\n\n')
}

const ageRating = (age) =>
  ({ 0: 'P', P: 'P', K: 'K', 13: 'T13', 16: 'T16', 18: 'T18' })[String(age ?? '').trim().toUpperCase()] ?? null
const dateOnly = (value) => (/^\d{4}-\d{2}-\d{2}/.test(value ?? '') ? value.slice(0, 10) : null)

const pageResponse = await fetchPage(pageUrl)
const pageHtml = await pageResponse.text()
const nextData = pageHtml.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)
const pageDetail = nextData ? JSON.parse(nextData[1]).props?.pageProps?.pageDetail : null
if (!pageResponse.ok || !pageDetail?.description) throw new Error(`No IMAX page copy at ${pageUrl}`)

await new Promise((resolve) => setTimeout(resolve, 700))
const apiResponse = await fetchPage(apiUrl, apiHeaders)
const api = await apiResponse.json()
const list = api?.data?.result
if (!apiResponse.ok || !Array.isArray(list)) throw new Error(`Unexpected IMAX API response: ${JSON.stringify(api).slice(0, 300)}`)

const catalog = new Map(
  catalogQuery(
    `select distinct on (slug) slug, status, version from catalog.movies
     where status in ('published', 'archived', 'draft', 'in_review', 'changes_requested')
     order by slug, version desc`,
  ).map((line) => {
    const [slug, status, version] = line.split('\t')
    return [slug, { status, version: Number(version) }]
  }),
)

const movies = list.map((movie) => ({
  slug: movie.slug,
  galaxyId: movie.id,
  title: String(movie.name ?? '').trim(),
  sourceUrl: `${site}/dat-ve/${movie.slug}/`,
  ageRating: ageRating(movie.age),
  durationMinutes: Number(movie.duration) > 0 ? Number(movie.duration) : null,
  galaxyStartDate: dateOnly(movie.startDate),
  galaxyEndDate: dateOnly(movie.endDate),
  posterUrl: movie.imagePortrait ?? null,
  landscapeUrl: movie.imageLandscape ?? null,
  catalog: catalog.get(movie.slug) ?? null,
}))
if (unknownEntities.size) console.warn(`Unknown HTML entities left as-is: ${[...unknownEntities].join(', ')}`)

const outputUrl = new URL(`db/imports/galaxy-imax-${capturedAt}.json`, root)
await writeFile(
  outputUrl,
  JSON.stringify(
    {
      source: `${apiUrl} (list) and ${pageUrl} (page copy)`,
      capturedAt,
      sourceOwner: 'Galaxy Cinema',
      note: 'Reference data for movies CineVerse already lists from the same source. Confirm licence before production use.',
      intro: {
        slug: 'movie-list-imax-intro',
        title: pageDetail.name?.trim() || 'Phim IMAX',
        summary: clean(pageDetail.seoData?.pageDescriptionMeta ?? '').slice(0, 2000) || null,
        bodyMarkdown: pageCopyToMarkdown(pageDetail.description),
        sourceUrl: pageUrl,
      },
      movies,
    },
    null,
    2,
  ) + '\n',
)
for (const movie of movies)
  console.log(`${movie.slug}: ${movie.catalog ? `catalog v${movie.catalog.version} ${movie.catalog.status}` : 'not in catalog'}`)
console.log(`\n${movies.length} IMAX movies. Wrote ${decodeURIComponent(outputUrl.pathname).replace(/^\//, '')}`)
