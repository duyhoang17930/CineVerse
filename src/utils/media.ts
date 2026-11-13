export function youtubeEmbedUrl(source: string | null | undefined): string | null {
  if (!source) return null
  try {
    const url = new URL(source)
    const host = url.hostname.toLowerCase()
    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0]
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : null
    }
    if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
      const id = url.searchParams.get('v')
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : null
    }
    if (host === 'www.youtube-nocookie.com' || host === 'youtube-nocookie.com') {
      return url.pathname.startsWith('/embed/') ? url.toString() : null
    }
  } catch {
    return null
  }
  return null
}
