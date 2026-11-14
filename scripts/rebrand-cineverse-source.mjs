// Rebrand application copy; source URLs, media filenames and provider identities
// remain stable so imported references and migration history keep working.
import fs from 'node:fs/promises'
const files = []
async function walk(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const path = dir + '/' + entry.name
    if (entry.isDirectory()) await walk(path)
    else if (/\.(tsx?|css)$/.test(path)) files.push(path)
  }
}
await walk('src')
let changed = 0
for (const path of files) {
  const original = await fs.readFile(path, 'utf8')
  const protectedParts = []
  const protect = (value) => {
    protectedParts.push(value)
    return `__ORIGINAL_REFERENCE_${protectedParts.length - 1}__`
  }
  const withAssetsProtected = original.replace(
    /(['"`])[^'"`\r\n]*galaxy[^'"`\r\n]*\.(?:jpe?g|png|svg|webp|avif|gif)(?:\?[^'"`\r\n]*)?\1/gi,
    protect,
  )
  let text = withAssetsProtected.replace(
    /https?:\/\/[^\s"'<>`]+|[\w.+-]+@[\w.-]+|(['"`])\/[^'"`\r\n]*galaxy[^'"`\r\n]*\1/gi,
    protect,
  )
  text = text.replace(/\bGalaxy\b/gi, 'CineVerse')
  text = text.replace(/__ORIGINAL_REFERENCE_(\d+)__/g, (_, i) => protectedParts[Number(i)])
  // Source attribution labels should not imply CineVerse owns imported media.
  if (!path.includes('/fixtures/'))
    text = text
      .replace(/Nguồn: CineVerse Cinema/g, 'Nguồn tham khảo')
      .replace(/>CineVerse Cinema<\/a>/g, '>Trang nguồn</a>')
  if (text !== original) {
    await fs.writeFile(path, text, 'utf8')
    changed++
  }
}
console.log(
  `Updated application copy in ${changed} files. External reference URLs and media paths preserved.`,
)
