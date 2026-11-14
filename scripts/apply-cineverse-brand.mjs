import { spawnSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const targets = [
  ['catalog', '20261114000011_catalog_cineverse_brand.sql'],
  ['cinema', '20261114000012_cinema_cineverse_brand.sql'],
  ['retail', '20261114000013_retail_cineverse_brand.sql'],
]
const run = (service, args, input) => {
  const result = spawnSync(
    'docker',
    ['compose', '-f', 'compose.backend.yml', 'exec', '-T', service + '-db', ...args],
    { input, maxBuffer: 128 * 1024 * 1024 },
  )
  if (result.status !== 0) throw Error(result.stderr.toString('utf8'))
  return result.stdout
}
if (!process.argv.includes('--apply')) {
  console.log('Pass --apply to back up and apply the CineVerse branding migrations.')
  process.exit(0)
}
const backup = 'artifacts/cineverse-brand-backup-' + Date.now()
await mkdir(backup, { recursive: true })
for (const [service] of targets)
  await writeFile(
    backup + '/' + service + '.sql',
    run(service, [
      'pg_dump',
      '-U',
      'postgres',
      '-d',
      'cineverse_' + service,
      '--no-owner',
      '--no-acl',
    ]),
  )
for (const [service, file] of targets) {
  const args = [
    'psql',
    '-U',
    'postgres',
    '-d',
    'cineverse_' + service,
    '-v',
    'ON_ERROR_STOP=1',
    '-At',
  ]
  if (
    run(service, args, `select count(*) from public.cineverse_migrations where migration='${file}'`)
      .toString('utf8')
      .trim() === '1'
  ) {
    console.log('Already applied: ' + file)
    continue
  }
  const sql = (await readFile('db/migrations/' + file, 'utf8'))
    .replace(/^begin;\s*/, '')
    .replace(/commit;\s*$/, '')
  const output = run(
    service,
    args,
    `begin;\n${sql}\ninsert into public.cineverse_migrations(migration) values ('${file}');\ncommit;`,
  )
  await writeFile(backup + '/' + service + '-result.txt', output)
  console.log('Applied ' + file)
}
console.log('Backups: ' + backup)
