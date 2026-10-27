import snapshots from './data/snapshot-routes.json'

export function resolveRoute(path: string, search = ''): { pathname: string; search: string } {
  const clean = path.replace(/\/$/, '') || '/'
  const match = clean.match(/^\/reference\/(\d+)$/)
  const snapshot = match ? snapshots.find((row) => row.id === Number(match[1])) : undefined
  const alias =
    snapshot ||
    snapshots.find((row) => row.sourcePath === clean && row.sourcePath !== row.route.split('?')[0])
  let target = alias?.route || clean
  if (!alias) {
    const replacements = [
      ['/product-category/', '/cinetag/'],
      ['/binh-luan-phim/', '/reviews/'],
      ['/movie-blog/', '/blog/'],
      ['/dien-vien/', '/people/actors/'],
      ['/dao-dien/', '/people/directors/'],
      ['/phim/', '/movies/'],
      ['/dat-ve/', '/movies/'],
    ]
    for (const [from, to] of replacements)
      if (clean.startsWith(from)) target = to + clean.slice(from.length)
  }
  const url = new URL(target, window.location.origin)
  new URLSearchParams(search).forEach((value, key) => url.searchParams.set(key, value))
  if (snapshot) url.searchParams.set('snapshot', String(snapshot.id))
  return { pathname: url.pathname, search: url.search }
}
