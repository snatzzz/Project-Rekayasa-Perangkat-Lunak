import type { Request, Response, NextFunction } from 'express'
import prisma from '../utils/prisma.js'
import { sendError } from '../utils/response.js'
import { hashToken, readBearerToken } from '../utils/session.js'

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: number
      tokenHash?: string
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = readBearerToken(req.headers.authorization)
    const session = token ? await prisma.session.findUnique({ where: { tokenHash: hashToken(token) } }) : null
    if (!session || session.expiresAt.getTime() <= Date.now()) {
      sendError(res, 'Silakan login terlebih dahulu', null, 401)
      return
    }
    req.userId = session.userId
    req.tokenHash = session.tokenHash
    next()
  } catch (err) {
    next(err)
  }
}
