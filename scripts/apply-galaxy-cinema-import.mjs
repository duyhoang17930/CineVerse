// Applies reviewed local SQL only; no crawling or external HTTP requests.
import { spawnSync } from 'node:child_process'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
const root = new URL('../', import.meta.url)
const imports = [
  ['cinema','20261114000002_galaxy_cinema_directory.sql'],
  ['catalog','20261114000003_galaxy_cinema_content.sql'],
  ['catalog','20261114000004_galaxy_cinema_media.sql'],
]
const execute = (service, command, input) => {
  const result = spawnSync('docker',['compose','-f','compose.backend.yml','exec','-T',`${service}-db`,...command],{input,maxBuffer:64*1024*1024})
  if (result.status !== 0) throw new Error(result.stderr.toString('utf8'))
  return result.stdout
}
if (!process.argv.includes('--apply')) {
  console.log('Review db/imports/galaxy-cinemas-2026-11-14.json and the generated migrations, then pass --apply. No database changes made.')
  process.exit(0)
}
const backup = new URL(`artifacts/galaxy-cinema-import-${Date.now()}/`,root)
await mkdir(backup,{recursive:true})
// Back up both databases before the first mutation.
for (const [service] of imports) {
  const dump = execute(service,['pg_dump','-U','postgres','-d',`cineverse_${service}`,'--no-owner','--no-acl'])
  await writeFile(new URL(`${service}-before.sql`,backup),dump)
}
for (const [service,file] of imports) {
  const args=['psql','-U','postgres','-d',`cineverse_${service}`,'-v','ON_ERROR_STOP=1','-At']
  const found=execute(service,args,`select count(*) from public.cineverse_migrations where migration='${file}';`).toString('utf8').trim()
  if (found==='1') { console.log(`Already applied: ${file}`); continue }
  const sql=(await readFile(new URL(`db/migrations/${file}`,root),'utf8')).replace(/^([\s\S]*?)begin;/,'$1').replace(/commit;\s*$/,'')
  const result=execute(service,args,`begin;\n${sql}\ninsert into public.cineverse_migrations(migration) values ('${file}');\ncommit;`)
  await writeFile(new URL(`${service}-result.txt`,backup),result)
  console.log(`Applied: ${file}`)
}
console.log(`Backups and transaction output: ${decodeURIComponent(backup.pathname).replace(/^\//,'')}`)
