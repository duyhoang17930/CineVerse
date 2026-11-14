// Captures synopsis, running time, age rating and credits from galaxycine.vn movie pages for every
// published CineVerse movie slug. Reads slugs from the local catalog (read-only) and writes a
// reviewed manifest; no database changes. Next step: generate-galaxy-movie-metadata-import.mjs.
// Usage: node scripts/capture-galaxy-movie-metadata.mjs
import { spawnSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const capturedAt = new Date().toISOString().slice(0, 10)
const site = 'https://www.galaxycine.vn'
const userAgent = 'Mozilla/5.0 (CineVerse content import)'
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const slugs = spawnSync(
  'docker',
  [
    'compose',
    '-f',
    'compose.backend.yml',
    'exec',
    '-T',
    'catalog-db',
    'psql',
    '-U',
    'postgres',
    '-d',
    'cineverse_catalog',
    '-At',
    '-c',
    "select distinct slug from catalog.movies where status = 'published' order by slug",
  ],
  { cwd: root },
)
  .stdout.toString('utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean)
if (!slugs.length)
  throw new Error('No published movie slugs found; is the catalog database running?')

// Galaxy answers cookieless requests with a cookie-setting redirect loop; keep a small jar.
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

const accents = { acute: '́', grave: '̀', circ: '̂', tilde: '̃', uml: '̈', ring: '̊', cedil: '̧' }
const named = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  laquo: '«',
  raquo: '»',
  middot: '·',
  bull: '•',
  times: '×',
  copy: '©',
  reg: '®',
  trade: '™',
  deg: '°',
  szlig: 'ß',
  eth: 'ð',
  ETH: 'Ð',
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
}
function htmlToText(html) {
  return (
    decode(
      (html ?? '')
        .replace(/<li[^>]*>/gi, '\n• ')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|h\d|ul|ol|li)>/gi, '\n')
        .replace(/<[^>]+>/g, ''),
    )
      .split('\n')
      .map((line) => line.replace(/[ \t ]+/g, ' ').trim())
      // Galaxy closes most synopses with a dated release/early-screening promo for its own cinemas
      // ("Phim mới … khởi chiếu 06.11.2026 tại các rạp …"); that is not part of the synopsis.
      .filter((line) => !/^Phim mới .*(khởi chiếu|suất chiếu|ra mắt|chiếu lại)/i.test(line))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  )
}
const names = (people) =>
  [
    ...new Set(
      (people ?? []).map((person) => person?.name?.replace(/\s+/g, ' ').trim()).filter(Boolean),
    ),
  ]
    .filter((name) => name.length <= 160)
    .slice(0, 30)
const ageRating = (age) =>
  ({ 0: 'P', P: 'P', K: 'K', 13: 'T13', 16: 'T16', 18: 'T18' })[
    String(age ?? '')
      .trim()
      .toUpperCase()
  ] ?? null

const movies = []
const missing = []
for (const slug of slugs) {
  const url = `${site}/dat-ve/${slug}/`
  try {
    const response = await fetchPage(url)
    const html = await response.text()
    const json = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)
    const detail = json ? JSON.parse(json[1]).props?.pageProps?.movieDetail : null
    if (!response.ok || !detail?.name) {
      missing.push({ slug, reason: `HTTP ${response.status}${detail ? '' : ', no movie data'}` })
    } else {
      const duration = Number(detail.duration)
      movies.push({
        slug,
        sourceUrl: url,
        galaxyTitle: detail.name.trim(),
        synopsis: htmlToText(detail.description).slice(0, 12000) || null,
        durationMinutes:
          Number.isInteger(duration) && duration >= 1 && duration <= 600 ? duration : null,
        ageRating: ageRating(detail.age),
        country: detail.country?.name ?? null,
        directors: names(detail.directors),
        cast: names(detail.actors),
        producers: names(detail.producers),
      })
    }
  } catch (error) {
    missing.push({ slug, reason: error instanceof Error ? error.message : String(error) })
  }
  console.log(`${slug}: ${movies.at(-1)?.slug === slug ? 'ok' : 'missing'}`)
  await sleep(700)
}
if (unknownEntities.size)
  console.warn(`Unknown HTML entities left as-is: ${[...unknownEntities].join(', ')}`)

const outputUrl = new URL(`db/imports/galaxy-movie-metadata-${capturedAt}.json`, root)
await writeFile(
  outputUrl,
  JSON.stringify(
    {
      source: 'Galaxy Cinema movie pages (galaxycine.vn/dat-ve/<slug>/)',
      capturedAt,
      sourceOwner: 'Galaxy Cinema',
      note: 'Reference metadata for movies CineVerse already lists from the same source. Confirm licence before production use.',
      movies,
      missing,
    },
    null,
    2,
  ) + '\n',
)
console.log(
  `\n${movies.length} captured, ${missing.length} missing. Wrote ${decodeURIComponent(outputUrl.pathname).replace(/^\//, '')}`,
)
