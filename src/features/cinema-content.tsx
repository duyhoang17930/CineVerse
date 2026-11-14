export type CinemaContent = {
  slug: string
  title: string
  category?: string | null
  bodyMarkdown?: string
  sourceUrl?: string | null
  sourceMedia?: Array<{ kind: string; url: string }>
}

export function CinemaContentBody({ value }: { value?: string }) {
  return <div className="space-y-4 break-words text-sm leading-7">
    {(value ?? '').split(/\n\s*\n/).filter(Boolean).map((paragraph, index) => <p key={index} className="whitespace-pre-wrap">
      {paragraph.split(/(https:\/\/[^\s]+)/).map((part, partIndex) => part.startsWith('https://')
        ? <a key={partIndex} href={part} target="_blank" rel="noreferrer" className="break-all text-blue-700 underline">{part}</a>
        : part)}
    </p>)}
  </div>
}
