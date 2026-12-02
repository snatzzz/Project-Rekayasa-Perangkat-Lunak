import type { Request, Response, NextFunction } from 'express'
import { ZodError } from 'zod'
import { Prisma } from '@prisma/client'
import { sendError } from '../utils/response.js'

// Unknown routes must answer with the same JSON envelope as every other endpoint
export function notFoundHandler(req: Request, res: Response): void {
  sendError(res, 'Endpoint tidak ditemukan', null, 404)
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
): void {
  console.error('Unhandled error:', err)

  if (err instanceof ZodError) {
    const errorMessages = err.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    sendError(res, 'Validasi input gagal', errorMessages, 400)
    return
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2025') {
      sendError(res, 'Data tidak ditemukan', null, 404)
      return
    }
    if (err.code === 'P2003') {
      sendError(res, 'Data relasi tidak valid', null, 400)
      return
    }
  }

  // express.json() rejects malformed / oversized bodies with a 4xx `status` (body-parser http-errors)
  const clientStatus = (err as { status?: unknown } | null)?.status
  if (typeof clientStatus === 'number' && clientStatus >= 400 && clientStatus < 500) {
    sendError(
      res,
      clientStatus === 413 ? 'Ukuran body request terlalu besar' : 'Format body request tidak valid',
      null,
      clientStatus
    )
    return
  }

  // Safely report error details to diagnose serverless deployment issues without leaking credentials
  const isDev = process.env.NODE_ENV !== 'production'
  let message: string = '';
let errorDetails: string[] | null = null;
if (isDev) {
  if (err instanceof Error) {
    message = err.message;
  } else {
    // Fallback for non‑Error unknown values
    message = String(err);
  }
} else {
  message = 'Terjadi kesalahan pada layanan';
}

  let statusCode = 500
  if (err instanceof Prisma.PrismaClientInitializationError) {
    // A cold or sleeping database is transient: 503 tells the client the request can be retried
    statusCode = 503
    message = 'Gagal inisialisasi koneksi database: ' + (err.errorCode || 'NO_CODE')
    // Details name the DB host and user: only expose them outside production
    errorDetails = isDev
      ? [err.message ? err.message.replace(/(\/\/[^:]+:)[^@]+(@)/, '$1***$2') : 'Initialization error']
      : null
  } else if (err instanceof Prisma.PrismaClientRustPanicError) {
    message = 'Database engine panic'
    errorDetails = isDev ? [err.message ? err.message.split('\n')[0] : 'Rust panic'] : null
  } else if (err instanceof Error) {
    // In production the raw message may carry internals (hosts, queries, credentials): keep it in the logs only
    message = isDev ? err.message : 'Terjadi kesalahan pada layanan'
    errorDetails = isDev ? [err.message ? err.message.split('\n')[0] : 'Error'] : null
  }

  sendError(res, message, errorDetails, statusCode)
}
