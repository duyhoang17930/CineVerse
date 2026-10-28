import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const services = new Set([
  'identity',
  'catalog',
  'cinema',
  'booking',
  'payments',
  'retail',
  'support',
])
const cliPath = fileURLToPath(new URL('../node_modules/supabase/dist/supabase.js', import.meta.url))
const rootPath = fileURLToPath(new URL('../', import.meta.url))
const command = process.argv[2]

function fail(message) {
  process.stderr.write(`${message}\n`)
  process.exit(1)
}

function runCli(args, capture = false) {
  const result = spawnSync(process.execPath, [cliPath, ...args], {
    cwd: rootPath,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    maxBuffer: 10 * 1024 * 1024,
  })

  if (result.error) fail('Could not start the pinned Supabase CLI. Run npm install and retry.')
  return result
}

function getDevelopmentProjectRef() {
  const projectRef = process.env.SUPABASE_DEV_PROJECT_REF?.trim()
  if (!projectRef)
    fail('Set SUPABASE_DEV_PROJECT_REF to the CineVerse development project reference.')

  const result = runCli(['projects', 'list', '--output', 'json'], true)
  if (result.status !== 0)
    fail('Could not list Supabase projects. Run npx supabase login and retry.')

  const jsonStart = result.stdout.indexOf('[')
  if (jsonStart < 0) fail('Supabase CLI did not return a project list.')

  let projects
  try {
    projects = JSON.parse(result.stdout.slice(jsonStart))
  } catch {
    fail('Supabase CLI returned an invalid project list.')
  }

  const project = projects.find((item) => (item.ref ?? item.id) === projectRef)
  if (!project || project.name !== 'cineverse-dev') {
    fail('The configured project reference must belong to a Supabase project named cineverse-dev.')
  }

  return projectRef
}

function ensureLinked(projectRef) {
  let linkedRef
  try {
    linkedRef = readFileSync(
      new URL('../supabase/.temp/project-ref', import.meta.url),
      'utf8',
    ).trim()
  } catch {
    fail('No Supabase project is linked. Run npm run supabase:link:dev first.')
  }
  if (linkedRef !== projectRef) {
    fail('The linked Supabase project does not match SUPABASE_DEV_PROJECT_REF.')
  }
}

if (command === 'link') {
  const projectRef = getDevelopmentProjectRef()
  const result = runCli(['link', '--project-ref', projectRef])
  process.exitCode = result.status ?? 1
} else if (['dry-run', 'push', 'seed', 'status', 'types'].includes(command)) {
  const projectRef = getDevelopmentProjectRef()
  ensureLinked(projectRef)

  if (command === 'dry-run') {
    const result = runCli(['db', 'push', '--linked', '--dry-run'])
    process.exitCode = result.status ?? 1
  } else if (command === 'push') {
    const result = runCli(['db', 'push', '--linked'])
    process.exitCode = result.status ?? 1
  } else if (command === 'seed') {
    const result = runCli([
      'db',
      'query',
      '--linked',
      '--file',
      'supabase/seeds/cineverse_ui_reference_seed.sql',
    ])
    process.exitCode = result.status ?? 1
  } else if (command === 'status') {
    const result = runCli(['migration', 'list', '--linked'])
    process.exitCode = result.status ?? 1
  } else {
    const serviceName = process.argv[3]
    if (!services.has(serviceName)) {
      fail('Choose one service: identity, catalog, cinema, booking, payments, retail, or support.')
    }
    const result = runCli(['gen', 'types', 'typescript', '--linked', '--schema', serviceName], true)
    if (result.status !== 0) {
      process.stderr.write(result.stderr)
      process.exitCode = result.status ?? 1
    } else {
      const outputPath = new URL(
        `../services/${serviceName}/src/database.types.ts`,
        import.meta.url,
      )
      writeFileSync(outputPath, result.stdout, 'utf8')
      process.stdout.write(`Generated ${serviceName} database types.\n`)
    }
  }
} else {
  fail('Usage: node scripts/supabase-dev.mjs <link|dry-run|push|seed|status|types> [service]')
}
