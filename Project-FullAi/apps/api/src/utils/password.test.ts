import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { hashPassword, verifyPassword } from './password.js'

describe('password hashing', () => {
  test('accepts the right password and rejects a wrong one', async () => {
    const stored = await hashPassword('rahasia123')
    assert.equal(await verifyPassword('rahasia123', stored), true)
    assert.equal(await verifyPassword('Rahasia123', stored), false)
  })

  test('never stores the plain password and salts every hash', async () => {
    const first = await hashPassword('rahasia123')
    const second = await hashPassword('rahasia123')
    assert.ok(!first.includes('rahasia123'))
    assert.notEqual(first, second)
  })

  test('rejects a stored value that is not a valid hash', async () => {
    assert.equal(await verifyPassword('rahasia123', 'rahasia123'), false)
    assert.equal(await verifyPassword('rahasia123', 'ab:cd'), false)
  })
})
