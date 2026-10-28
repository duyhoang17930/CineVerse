import { z } from 'zod'

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).optional(),
  CORS_ORIGINS: z.string().optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
})

export interface RuntimeConfig {
  serviceName: string
  environment: 'development' | 'test' | 'production'
  port: number
  corsOrigins: string[]
  trustProxyHops: number
}

export function readRuntimeConfig(
  serviceName: string,
  defaultPort: number,
  publicGateway = false,
): RuntimeConfig {
  const result = schema.safeParse(process.env)
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join('.')).join(', ')
    throw new Error('Invalid environment configuration: ' + fields)
  }

  const environment = result.data.NODE_ENV
  const corsOrigins = (result.data.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  if (publicGateway && environment === 'production' && corsOrigins.length === 0)
    throw new Error('CORS_ORIGINS is required for the public gateway in production')

  for (const origin of corsOrigins) {
    let parsed: URL
    try {
      parsed = new URL(origin)
    } catch {
      throw new Error('CORS_ORIGINS must contain absolute origins')
    }
    if (parsed.origin !== origin || !['http:', 'https:'].includes(parsed.protocol))
      throw new Error('CORS_ORIGINS must contain origins without paths')
    if (environment === 'production' && parsed.protocol !== 'https:')
      throw new Error('Production CORS origins must use HTTPS')
  }

  return {
    serviceName,
    environment,
    port: result.data.PORT ?? defaultPort,
    corsOrigins,
    trustProxyHops: result.data.TRUST_PROXY_HOPS,
  }
}
