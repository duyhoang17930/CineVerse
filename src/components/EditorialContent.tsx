export type ContentBlock =
  | { kind: 'paragraph' | 'quote'; text: string }
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'image'; src: string; alt: string }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'table'; rows: { text: string; header: boolean; colSpan: number; rowSpan: number }[][] }

function ContentTable({ rows }: Extract<ContentBlock, { kind: 'table' }>) {
  return (
    <div className="my-6 overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <tbody>
          {rows.map((cells, rowIndex) => (
            <tr key={rowIndex}>
              {cells.map((cell, columnIndex) =>
                cell.header ? (
                  <th
                    key={columnIndex}
                    colSpan={cell.colSpan}
                    rowSpan={cell.rowSpan}
                    className="border border-line bg-blue-50 p-3 text-left font-bold"
                  >
                    {cell.text}
                  </th>
                ) : (
                  <td
                    key={columnIndex}
                    colSpan={cell.colSpan}
                    rowSpan={cell.rowSpan}
                    className="border border-line p-3 align-top"
                  >
                    {cell.text}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ContentSection({ block }: { block: ContentBlock }) {
  switch (block.kind) {
    case 'paragraph':
      return <p className="my-4 whitespace-pre-line text-sm leading-7">{block.text}</p>
    case 'quote':
      return (
        <blockquote className="my-6 border-l-4 border-brand bg-orange-50 p-5 leading-7">
          {block.text}
        </blockquote>
      )
    case 'heading':
      return block.level === 2 ? (
        <h2 className="mb-4 mt-8 text-xl font-bold">{block.text}</h2>
      ) : (
        <h3 className="mb-3 mt-6 text-lg font-bold">{block.text}</h3>
      )
    case 'image':
      return (
        <figure className="my-6">
          <img
            src={block.src}
            alt={block.alt}
            loading="lazy"
            className="mx-auto max-h-[700px] max-w-full object-contain"
          />
        </figure>
      )
    case 'table':
      return <ContentTable {...block} />
    case 'list':
      return block.ordered ? (
        <ol className="my-4 list-decimal space-y-2 pl-6 text-sm leading-7">
          {block.items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ol>
      ) : (
        <ul className="my-4 list-disc space-y-2 pl-6 text-sm leading-7">
          {block.items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      )
  }
}

export function EditorialContent({ blocks }: { blocks: ContentBlock[] }) {
  return (
    <div className="editorial-content min-w-0 break-words">
      {blocks.map((block, index) => (
        <ContentSection key={index} block={block} />
      ))}
    </div>
  )
}
