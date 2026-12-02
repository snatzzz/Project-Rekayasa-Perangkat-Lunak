import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// Remote (TiDB Cloud) connections need strict TLS, one connection per serverless instance and
// enough time for a sleeping cluster to wake up. Parameters already present in the URL win.
const REMOTE_PARAMS: Array<[string, string]> = [
  ['sslaccept', 'strict'],
  ['connection_limit', '1'],
  ['connect_timeout', '15'],
  ['pool_timeout', '15'],
]
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1'])

export function buildDatasourceUrl(rawUrl: string): string {
  let host: string
  try {
    host = new URL(rawUrl).hostname
  } catch {
    return rawUrl
  }
  if (LOCAL_HOSTS.has(host)) return rawUrl

  const query = rawUrl.includes('?') ? rawUrl.slice(rawUrl.indexOf('?') + 1) : ''
  const present = new Set(query.split('&').map((pair) => pair.split('=')[0]))
  const missing = REMOTE_PARAMS.filter(([key]) => !present.has(key)).map(([key, value]) => `${key}=${value}`)
  if (missing.length === 0) return rawUrl
  return `${rawUrl}${rawUrl.includes('?') ? '&' : '?'}${missing.join('&')}`
}

export function createPrismaClient(rawUrl = process.env.DATABASE_URL || ''): PrismaClient {
  return new PrismaClient({
    ...(rawUrl ? { datasourceUrl: buildDatasourceUrl(rawUrl) } : {}),
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  })
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

export default prisma
