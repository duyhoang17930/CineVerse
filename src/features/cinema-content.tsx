import type { ReactNode } from 'react'

export type ContentMedia = { kind: string; url: string; sourcePageUrl?: string | null; position?: number }

export type CinemaContent = {
  slug: string
  title: string
  summary?: string | null
  category?: string | null
  bodyMarkdown?: string
  sourceUrl?: string | null
  sourceMedia?: ContentMedia[]
}

export function mediaUrls(item: Pick<CinemaContent, 'sourceMedia'> | undefined, kind: string): string[] {
  return (item?.sourceMedia ?? [])
    .filter((media) => media.kind === kind)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((media) => media.url)
}

export function coverImage(item: Pick<CinemaContent, 'sourceMedia'> | undefined): string | null {
  return mediaUrls(item, 'cover')[0] ?? mediaUrls(item, 'landscape')[0] ?? mediaUrls(item, 'still')[0] ?? null
}

/** Removes the trailing "Nguồn: …" / "Đối chiếu ngày …" attribution paragraphs from imported bodies. */
export function splitAttribution(value?: string): { body: string; sources: string[] } {
  const paragraphs = (value ?? '').split(/\n\s*\n/)
  const sources: string[] = []
  while (paragraphs.length && /^(Nguồn:|Đối chiếu ngày)/.test(paragraphs.at(-1)!.trim())) {
    sources.unshift(...(paragraphs.pop()!.match(/https:\/\/\S+/g) ?? []))
  }
  return { body: paragraphs.join('\n\n'), sources }
}

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|https:\/\/[^\s]+)/).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>
    if (part.startsWith('https://')) {
      return <a key={index} href={part} target="_blank" rel="noreferrer" className="break-all text-blue-700 underline">{part}</a>
    }
    return part
  })
}

/** Renders the small Markdown subset used by imported content: paragraphs, **bold**, "- " lists and links. */
export function CinemaContentBody({ value, className = 'text-sm leading-7' }: { value?: string; className?: string }) {
  const blocks = (value ?? '').split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean)
  const groups: Array<{ list: boolean; items: string[] }> = []
  for (const block of blocks) {
    const list = block.startsWith('- ')
    const last = groups.at(-1)
    if (list && last?.list) last.items.push(block.slice(2))
    else groups.push({ list, items: [list ? block.slice(2) : block] })
  }
  return <div className={'space-y-3 break-words ' + className}>
    {groups.map((group, index) => group.list
      ? <ul key={index} className="list-disc space-y-1 pl-6">{group.items.map((item, itemIndex) => <li key={itemIndex}>{inline(item)}</li>)}</ul>
      : <p key={index} className="whitespace-pre-wrap">{inline(group.items[0]!)}</p>)}
  </div>
}
