// Captures genres (Galaxy "categories") and running time from galaxycine.vn movie pages for every
// published CineVerse movie slug. Reads slugs from the local catalog (read-only) and writes a
// reviewed manifest; no database changes. Next step: generate-galaxy-movie-genres-import.mjs.
// Usage: node scripts/capture-galaxy-movie-genres.mjs
import { spawnSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const capturedAt = new Date().toISOString().slice(0, 10)
const site = 'https://www.galaxycine.vn'
const userAgent = 'Mozilla/5.0 (CineVerse content import)'
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Galaxy genre names → CineVerse genre slugs (English, matching the existing catalog.genres rows).
const genreSlugs = {
  'hành động': 'action',
  'hài': 'comedy',
  'gia đình': 'family',
  'kinh dị': 'horror',
  'tâm lý': 'psychological',
  'tình cảm': 'romance',
  'giật gân': 'thriller',
  'giả tưởng': 'fantasy',
  'hoạt hình': 'animation',
  'phiêu lưu': 'adventure',
  'khoa học viễn tưởng': 'sci-fi',
  'viễn tưởng': 'sci-fi',
  'chính kịch': 'drama',
  'lịch sử': 'history',
  'tài liệu': 'documentary',
  'âm nhạc': 'music',
  'chiến tranh': 'war',
  'hình sự': 'crime',
  'tội phạm': 'crime',
  'bí ẩn': 'mystery',
  'thần thoại': 'mythology',
  'thể thao': 'sports',
  'tiểu sử': 'biography',
  'lãng mạn': 'romance',
  'võ thuật': 'martial-arts',
  'siêu anh hùng': 'superhero',
  'nhạc kịch': 'musical',
  'kỳ ảo': 'fantasy',
}
const fold = (value) => value.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()
const asciiSlug = (value) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
const titleCase = (value) => value.charAt(0).toUpperCase() + value.slice(1)

const slugs = spawnSync(
  'docker',
  [
    'compose', '-f', 'compose.backend.yml', 'exec', '-T', 'catalog-db', 'psql', '-U', 'postgres',
    '-d', 'cineverse_catalog', '-At', '-c',
    "select distinct slug from catalog.movies where status = 'published' order by slug",
  ],
  { cwd: root },
)
  .stdout.toString('utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean)
if (!slugs.length) throw new Error('No published movie slugs found; is the catalog database running?')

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

const movies = []
const missing = []
const unmapped = new Set()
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
      const genres = []
      for (const category of detail.categories ?? []) {
        const name = String(category?.name ?? '').replace(/\s+/g, ' ').trim()
        if (!name) continue
        let genreSlug = genreSlugs[fold(name)]
        if (!genreSlug) {
          unmapped.add(name)
          genreSlug = asciiSlug(category.slug || name)
        }
        if (!genres.some((genre) => genre.slug === genreSlug))
          genres.push({ slug: genreSlug, name: titleCase(fold(name)), galaxySlug: category.slug ?? null })
      }
      movies.push({
        slug,
        sourceUrl: url,
        galaxyTitle: detail.name.trim(),
        durationMinutes: Number.isInteger(duration) && duration >= 1 && duration <= 600 ? duration : null,
        genres,
      })
    }
  } catch (error) {
    missing.push({ slug, reason: error instanceof Error ? error.message : String(error) })
  }
  const last = movies.at(-1)
  console.log(`${slug}: ${last?.slug === slug ? `${last.durationMinutes ?? '-'} min, ${last.genres.map((g) => g.slug).join(', ') || 'no genres'}` : 'missing'}`)
  await sleep(700)
}
if (unmapped.size) console.warn(`Genre names without a mapping (slug derived from Galaxy): ${[...unmapped].join(', ')}`)

const outputUrl = new URL(`db/imports/galaxy-movie-genres-${capturedAt}.json`, root)
await writeFile(
  outputUrl,
  JSON.stringify(
    {
      source: 'Galaxy Cinema movie pages (galaxycine.vn/dat-ve/<slug>/), movieDetail.categories and duration',
      capturedAt,
      sourceOwner: 'Galaxy Cinema',
      note: 'Genres and running times for movies CineVerse already lists from the same source. A duration of 0 on the source is recorded as null (unknown).',
      movies,
      missing,
    },
    null,
    2,
  ) + '\n',
)
console.log(`\n${movies.length} captured, ${missing.length} missing. Wrote ${decodeURIComponent(outputUrl.pathname).replace(/^\//, '')}`)
