import { invoke, restorePrisma, stubPrisma, stubTransaction } from '../tests/helpers/testHelpers.js'
import assert from 'node:assert/strict'
import { afterEach, before, describe, test } from 'node:test'
import { Prisma } from '@prisma/client'

import { login, logout, register, updateProfile } from './auth.controller.js'
import { hashPassword, verifyPassword } from '../utils/password.js'
import { hashToken } from '../utils/session.js'

let passwordHash = ''
before(async () => {
  passwordHash = await hashPassword('rahasia123')
})
afterEach(() => restorePrisma())

const makeUser = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  name: 'Budi',
  nameKey: 'budi',
  email: 'budi@example.com',
  passwordHash,
  createdAt: new Date(),
  ...overrides,
})
const body = { name: 'Budi', email: 'budi@example.com', password: 'rahasia123' }

function stubSessions() {
  stubPrisma('session', 'deleteMany', async () => ({ count: 0 }))
  return stubPrisma('session', 'create', async () => ({}))
}

function stubRegister({ userCount = 1 } = {}) {
  stubTransaction()
  stubPrisma('user', 'findMany', async () => [])
  stubPrisma('user', 'count', async () => userCount)
  const create = stubPrisma('user', 'create', async ({ data }) => makeUser(data))
  const claim = stubPrisma('motorcycle', 'updateMany', async () => ({ count: 2 }))
  const session = stubSessions()
  return { create, claim, session }
}

describe('register', () => {
  test('creates the account with a hashed password and returns a token without the hash', async () => {
    const { create, session } = stubRegister()

    const { res } = await invoke(register, { body })

    const { data } = create.mock.calls[0].arguments[0]
    assert.equal(data.nameKey, 'budi')
    assert.equal(await verifyPassword('rahasia123', data.passwordHash), true)
    assert.equal(res.statusCode, 201)
    assert.deepEqual(res.body.data.user, { id: 1, name: 'Budi', email: 'budi@example.com' })
    // Only the hash of the token reaches the database
    assert.equal(session.mock.calls[0].arguments[0].data.tokenHash, hashToken(res.body.data.token))
  })

  test('the first account claims the motorcycles that have no owner', async () => {
    const { claim } = stubRegister({ userCount: 1 })

    await invoke(register, { body })

    assert.deepEqual(claim.mock.calls[0].arguments[0], { where: { userId: null }, data: { userId: 1 } })
  })

  test('later accounts claim nothing', async () => {
    const { claim } = stubRegister({ userCount: 2 })

    await invoke(register, { body })

    assert.equal(claim.mock.callCount(), 0)
  })

  const duplicates: Array<[string, { nameKey: string; email: string }, string]> = [
    ['name in other letter case', { nameKey: 'budi', email: 'lain@example.com' }, 'Nama sudah dipakai akun lain'],
    ['email', { nameKey: 'lain', email: 'budi@example.com' }, 'Email sudah terdaftar'],
    ['name and email', { nameKey: 'budi', email: 'budi@example.com' }, 'Nama dan email sudah dipakai akun lain'],
  ]
  for (const [label, existing, message] of duplicates) {
    test(`rejects a duplicate ${label} with 409 and creates nothing`, async () => {
      const findMany = stubPrisma('user', 'findMany', async () => [existing])
      const create = stubPrisma('user', 'create', async () => makeUser())

      const { res } = await invoke(register, { body: { ...body, name: 'BUDI' } })

      assert.equal(res.statusCode, 409)
      assert.equal(res.body.message, message)
      assert.equal(create.mock.callCount(), 0)
      assert.deepEqual(findMany.mock.calls[0].arguments[0].where, {
        OR: [{ nameKey: 'budi' }, { email: 'budi@example.com' }],
      })
    })
  }

  test('answers 409 when the unique index catches a simultaneous registration', async () => {
    stubTransaction()
    stubPrisma('user', 'findMany', async () => [])
    stubPrisma('user', 'create', async () => {
      throw new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: '5' })
    })

    const { res, next } = await invoke(register, { body })

    assert.equal(res.statusCode, 409)
    assert.equal(next.mock.callCount(), 0)
  })
})

describe('login', () => {
  test('accepts an email in any letter case', async () => {
    const find = stubPrisma('user', 'findUnique', async () => makeUser())
    stubSessions()

    const { res } = await invoke(login, { body: { identifier: ' BUDI@example.com ', password: 'rahasia123' } })

    assert.deepEqual(find.mock.calls[0].arguments[0], { where: { email: 'budi@example.com' } })
    assert.equal(res.statusCode, 200)
    assert.match(res.body.data.token, /^[a-f0-9]{64}$/)
  })

  test('accepts a name instead of an email', async () => {
    const find = stubPrisma('user', 'findUnique', async () => makeUser())
    stubSessions()

    const { res } = await invoke(login, { body: { identifier: 'Budi', password: 'rahasia123' } })

    assert.deepEqual(find.mock.calls[0].arguments[0], { where: { nameKey: 'budi' } })
    assert.equal(res.statusCode, 200)
  })

  test('gives the same 401 for a wrong password and an unknown account, without a session', async () => {
    const session = stubSessions()
    stubPrisma('user', 'findUnique', async () => makeUser())
    const wrong = await invoke(login, { body: { identifier: 'budi', password: 'salah-sekali' } })
    restorePrisma()
    stubPrisma('user', 'findUnique', async () => null)
    const unknown = await invoke(login, { body: { identifier: 'siapa', password: 'rahasia123' } })

    assert.equal(wrong.res.statusCode, 401)
    assert.deepEqual(unknown.res.body, wrong.res.body)
    assert.equal(session.mock.callCount(), 0)
  })
})

describe('logout', () => {
  test('removes only the current session', async () => {
    const remove = stubPrisma('session', 'deleteMany', async () => ({ count: 1 }))

    await invoke(logout, { userId: 1, tokenHash: 'abc' })

    assert.deepEqual(remove.mock.calls[0].arguments[0], { where: { tokenHash: 'abc' } })
  })
})

describe('updateProfile', () => {
  function stubProfile(others: unknown[] = []) {
    stubPrisma('user', 'findUnique', async () => makeUser())
    const findMany = stubPrisma('user', 'findMany', async () => others)
    const update = stubPrisma('user', 'update', async ({ data }) => makeUser(data))
    const removeSessions = stubPrisma('session', 'deleteMany', async () => ({ count: 1 }))
    return { findMany, update, removeSessions }
  }
  const run = (input: Record<string, unknown>) => invoke(updateProfile, { userId: 1, tokenHash: 'abc', body: input })

  test('renames without asking for the password and ignores the own record in the duplicate check', async () => {
    const { findMany, update, removeSessions } = stubProfile()

    const { res } = await run({ name: 'Budi Baru', email: 'budi@example.com' })

    assert.equal(res.statusCode, 200)
    assert.deepEqual(findMany.mock.calls[0].arguments[0].where.NOT, { id: 1 })
    assert.deepEqual(update.mock.calls[0].arguments[0].data, {
      name: 'Budi Baru',
      nameKey: 'budi baru',
      email: 'budi@example.com',
    })
    assert.equal(removeSessions.mock.callCount(), 0)
  })

  test('refuses to change the email without the current password', async () => {
    const { update } = stubProfile()

    const { res } = await run({ name: 'Budi', email: 'baru@example.com' })

    assert.equal(res.statusCode, 400)
    assert.equal(update.mock.callCount(), 0)
  })

  test('refuses a new password when the current one is wrong', async () => {
    const { update } = stubProfile()

    const { res } = await run({ ...body, currentPassword: 'salah-sekali', newPassword: 'passwordbaru' })

    assert.equal(res.statusCode, 400)
    assert.equal(update.mock.callCount(), 0)
  })

  test('stores the new password hashed and signs out other devices', async () => {
    const { update, removeSessions } = stubProfile()

    const { res } = await run({
      name: 'Budi',
      email: 'budi@example.com',
      currentPassword: 'rahasia123',
      newPassword: 'passwordbaru',
    })

    assert.equal(res.statusCode, 200)
    assert.equal(await verifyPassword('passwordbaru', update.mock.calls[0].arguments[0].data.passwordHash), true)
    assert.deepEqual(removeSessions.mock.calls[0].arguments[0], { where: { userId: 1, NOT: { tokenHash: 'abc' } } })
  })

  test('rejects a name that belongs to another account', async () => {
    const { update } = stubProfile([{ nameKey: 'siti', email: 'siti@example.com' }])

    const { res } = await run({ name: 'Siti', email: 'budi@example.com' })

    assert.equal(res.statusCode, 409)
    assert.equal(res.body.message, 'Nama sudah dipakai akun lain')
    assert.equal(update.mock.callCount(), 0)
  })
})
