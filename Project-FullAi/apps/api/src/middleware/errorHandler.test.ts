import assert from 'node:assert/strict'
import { afterEach, beforeEach, mock, test } from 'node:test'
import type { NextFunction, Request, Response } from 'express'
import { Prisma } from '@prisma/client'
import { z } from 'zod'

import { errorHandler } from './errorHandler.js'

interface FakeResponse {
  statusCode: number | undefined
  body: { success: boolean; message: string; error?: unknown } | undefined
  status(code: number): FakeResponse
  json(payload: FakeResponse['body']): FakeResponse
}

function createFakeResponse(): FakeResponse {
  const res: FakeResponse = {
    statusCode: undefined,
    body: undefined,
    status(code) {
      res.statusCode = code
      return res
    },
    json(payload) {
      res.body = payload
      return res
    },
  }
  return res
}

function runHandler(err: unknown): FakeResponse {
  const res = createFakeResponse()
  const next: NextFunction = () => {}
  errorHandler(err, {} as Request, res as unknown as Response, next)
  return res
}

function knownRequestError(code: string): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError(`Prisma error ${code}`, { code, clientVersion: '5.22.0' })
}

let originalNodeEnv: string | undefined

beforeEach(() => {
  originalNodeEnv = process.env.NODE_ENV
  // Silence the handler's diagnostic logging during tests
  mock.method(console, 'error', () => {})
})

afterEach(() => {
  if (originalNodeEnv === undefined) {
    delete process.env.NODE_ENV
  } else {
    process.env.NODE_ENV = originalNodeEnv
  }
  mock.restoreAll()
})

test('maps a ZodError to 400 with "path: message" validation details', () => {
  const parsed = z.object({ brand: z.string().min(1) }).safeParse({ brand: '' })
  assert.equal(parsed.success, false)

  const res = runHandler(parsed.error)

  assert.equal(res.statusCode, 400)
  assert.equal(res.body?.message, 'Validasi input gagal')
  assert.ok(Array.isArray(res.body?.error))
  const details = res.body?.error as string[]
  assert.equal(details.length, 1)
  assert.match(details[0], /^brand: /)
})

test('maps Prisma P2025 (record not found) to 404', () => {
  const res = runHandler(knownRequestError('P2025'))

  assert.equal(res.statusCode, 404)
  assert.deepEqual(res.body, { success: false, message: 'Data tidak ditemukan', error: null })
})

test('maps Prisma P2003 (foreign key violation) to 400', () => {
  const res = runHandler(knownRequestError('P2003'))

  assert.equal(res.statusCode, 400)
  assert.equal(res.body?.message, 'Data relasi tidak valid')
})

test('treats an unmapped Prisma known error code as a generic 500', () => {
  process.env.NODE_ENV = 'development'

  const res = runHandler(knownRequestError('P2002'))

  assert.equal(res.statusCode, 500)
  assert.equal(res.body?.message, 'Prisma error P2002')
})

test('exposes the error message and only its first line as detail in development', () => {
  process.env.NODE_ENV = 'development'

  const res = runHandler(new Error('Something broke\n    at stack frame'))

  assert.equal(res.statusCode, 500)
  assert.equal(res.body?.message, 'Something broke\n    at stack frame')
  assert.deepEqual(res.body?.error, ['Something broke'])
})

test('returns a generic message without details for non-Error throwables in production', () => {
  process.env.NODE_ENV = 'production'

  const res = runHandler('raw string with internal info')

  assert.equal(res.statusCode, 500)
  assert.deepEqual(res.body, { success: false, message: 'Terjadi kesalahan pada layanan', error: null })
})

test('masks the database password in Prisma initialization error details outside production', () => {
  process.env.NODE_ENV = 'development'
  const err = new Prisma.PrismaClientInitializationError(
    "Can't reach database at mysql://dbuser:SuperSecret123@db.example.com:4000/app",
    '5.22.0',
    'P1001'
  )

  const res = runHandler(err)

  // P13-01 (#1): a cold-start init failure is transient, so it is reported as a retryable 503
  assert.equal(res.statusCode, 503)
  assert.equal(res.body?.message, 'Gagal inisialisasi koneksi database: P1001')
  const serialized = JSON.stringify(res.body)
  assert.ok(!serialized.includes('SuperSecret123'))
  assert.ok(serialized.includes('//dbuser:***@'))
})

test('hides database host and user from Prisma initialization errors in production', () => {
  process.env.NODE_ENV = 'production'
  const err = new Prisma.PrismaClientInitializationError(
    "Can't reach database at mysql://dbuser:SuperSecret123@db.example.com:4000/app",
    '5.22.0',
    'P1001'
  )

  const res = runHandler(err)

  assert.equal(res.statusCode, 503)
  assert.equal(res.body?.message, 'Gagal inisialisasi koneksi database: P1001')
  const serialized = JSON.stringify(res.body)
  assert.ok(!serialized.includes('dbuser'))
  assert.ok(!serialized.includes('db.example.com'))
  assert.ok(!serialized.includes('SuperSecret123'))
})

test(
  'does not leak internal error messages in production',
  () => {
    process.env.NODE_ENV = 'production'

    const res = runHandler(new Error('connect failed: password=hunter2'))

    assert.equal(res.statusCode, 500)
    assert.ok(!JSON.stringify(res.body).includes('hunter2'))
  }
)
