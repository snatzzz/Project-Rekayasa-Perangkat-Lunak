import { createHash, randomBytes } from 'node:crypto'
import prisma from './prisma.js'

export const SESSION_DAYS = 7

// Only the SHA-256 of a token is stored, so a leaked database cannot be used to log in
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export async function createSession(userId: number): Promise<string> {
  const token = randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000)
  await prisma.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } })
  await prisma.session.create({ data: { tokenHash: hashToken(token), userId, expiresAt } })
  return token
}

export function readBearerToken(header: string | undefined): string | null {
  const match = /^Bearer ([a-f0-9]{64})$/.exec(header ?? '')
  return match ? match[1] : null
}
