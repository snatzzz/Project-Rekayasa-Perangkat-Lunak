// Real HTTP requests through the routers: proves that login and ownership are actually wired in.
import { test, before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'

process.env.DATABASE_URL = 'mysql://auth:auth@127.0.0.1:1/auth_test'
process.env.NODE_ENV = 'production'
process.env.VERCEL = '1'

const { default: app } = await import('../server.js')
const { stubPrisma, restorePrisma, daysAgo, daysAhead, makeMotorcycle } = await import('./helpers/testHelpers.js')
const { hashToken } = await import('../utils/session.js')

let server: Server
let baseUrl = ''
const token = 'a'.repeat(64)

before(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
      resolve()
    })
  })
})
after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})
afterEach(() => restorePrisma())

const call = (path: string, method = 'GET', auth: string | null = token) =>
  fetch(`${baseUrl}/api${path}`, { method, headers: auth ? { Authorization: `Bearer ${auth}` } : {} })

function stubSession(expiresAt = daysAhead(1)) {
  return stubPrisma('session', 'findUnique', async () => ({ userId: 7, tokenHash: hashToken(token), expiresAt }))
}

test('every data endpoint answers 401 without a token', async () => {
  const requests: Array<[string, string]> = [
    ['/motorcycles', 'GET'],
    ['/motorcycles', 'POST'],
    ['/motorcycles/1/dashboard', 'GET'],
    ['/services/1', 'DELETE'],
    ['/maintenance/1', 'PUT'],
    ['/auth/me', 'GET'],
    ['/auth/logout', 'POST'],
  ]
  for (const [path, method] of requests) {
    assert.equal((await call(path, method, null)).status, 401, `${method} ${path}`)
  }
})

test('an expired session is refused', async () => {
  stubSession(daysAgo(1))
  assert.equal((await call('/motorcycles')).status, 401)
})

test('a valid session is looked up by token hash and lists only that user', async () => {
  const session = stubSession()
  const findMany = stubPrisma('motorcycle', 'findMany', async () => [])

  const res = await call('/motorcycles')

  assert.equal(res.status, 200)
  assert.deepEqual(session.mock.calls[0].arguments[0], { where: { tokenHash: hashToken(token) } })
  assert.deepEqual(findMany.mock.calls[0].arguments[0].where, { userId: 7 })
})

test("another user's motorcycle answers 404 and is not deleted", async () => {
  stubSession()
  const owner = stubPrisma('motorcycle', 'findFirst', async () => null)
  const read = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 3 }))

  const res = await call('/motorcycles/3', 'DELETE')

  assert.equal(res.status, 404)
  assert.deepEqual(owner.mock.calls[0].arguments[0].where, { id: 3, userId: 7 })
  assert.equal(read.mock.callCount(), 0)
})

test("another user's service and schedule answer 404", async () => {
  stubSession()
  const service = stubPrisma('serviceHistory', 'findFirst', async () => null)
  const schedule = stubPrisma('maintenanceSchedule', 'findFirst', async () => null)

  assert.equal((await call('/services/5', 'DELETE')).status, 404)
  assert.equal((await call('/maintenance/6', 'DELETE')).status, 404)
  assert.deepEqual(service.mock.calls[0].arguments[0].where, { id: 5, motorcycle: { userId: 7 } })
  assert.deepEqual(schedule.mock.calls[0].arguments[0].where, { id: 6, motorcycle: { userId: 7 } })
})

test('the owner reaches the controller', async () => {
  stubSession()
  stubPrisma('motorcycle', 'findFirst', async () => ({ id: 3 }))
  stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 3 }))

  const res = await call('/motorcycles/3')

  assert.equal(res.status, 200)
  assert.equal((await res.json()).data.id, 3)
})
