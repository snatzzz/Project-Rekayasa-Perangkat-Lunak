import './testEnv.js'
import { mock } from 'node:test'
import type { Request, Response, NextFunction } from 'express'
import prisma from '../../utils/prisma.js'

// Prisma 5 model delegates are proxies without own property descriptors, so
// `mock.method(prisma.motorcycle, 'findUnique')` throws. Assigning a mock.fn
// through the proxy's `set` trap works, and is reverted by restorePrisma().
type AnyFn = (...args: any[]) => any
type Model = 'motorcycle' | 'mileageRecord' | 'serviceHistory' | 'maintenanceSchedule' | 'user' | 'session'

const restorers: Array<() => void> = []

function patch(target: Record<string, unknown>, key: string, impl: AnyFn) {
  const original = target[key]
  const fn = mock.fn(impl)
  target[key] = fn
  restorers.push(() => {
    target[key] = original
  })
  return fn
}

export function stubPrisma(model: Model, op: string, impl: AnyFn) {
  return patch((prisma as unknown as Record<string, Record<string, unknown>>)[model], op, impl)
}

// Resolves array-style transactions with the (already stubbed) operation results, and runs
// interactive transactions against the (stubbed) client itself.
export function stubTransaction() {
  return patch(prisma as unknown as Record<string, unknown>, '$transaction', async (ops: unknown) =>
    typeof ops === 'function' ? ops(prisma) : Promise.all(ops as unknown[])
  )
}

export function restorePrisma() {
  while (restorers.length > 0) restorers.pop()!()
}

export interface FakeResponse {
  statusCode?: number
  body?: any
}

type Handler = (req: Request, res: Response, next: NextFunction) => Promise<void>

export async function invoke(handler: Handler, req: { params?: Record<string, string>; body?: unknown; userId?: number; tokenHash?: string } = {}) {
  const res: FakeResponse & Record<string, unknown> = {}
  res.status = (code: number) => {
    res.statusCode = code
    return res
  }
  res.json = (body: unknown) => {
    res.body = body
    return res
  }
  const next = mock.fn((_err?: unknown) => {})
  const fakeReq = {
    params: req.params ?? {},
    body: req.body,
    userId: req.userId,
    tokenHash: req.tokenHash,
  } as unknown as Request
  await handler(fakeReq, res as unknown as Response, next as unknown as NextFunction)
  return { res: res as FakeResponse, next }
}

export function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000)
}

export function daysAhead(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
}

export function makeMotorcycle(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    brand: 'Honda',
    model: 'Beat',
    year: 2020,
    currentMileage: 10000,
    createdAt: daysAgo(100),
    ...overrides,
  }
}

export function makeSchedule(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    motorcycleId: 1,
    maintenanceType: 'Ganti Oli',
    intervalKm: 5000,
    intervalDays: 180,
    lastServiceMileage: 9000,
    lastServiceDate: daysAgo(1),
    createdAt: daysAgo(30),
    ...overrides,
  }
}
