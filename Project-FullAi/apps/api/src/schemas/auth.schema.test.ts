import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { loginSchema, registerSchema, updateProfileSchema } from './auth.schema.js'

const valid = { name: 'Budi Santoso', email: 'budi@example.com', password: 'rahasia123' }

describe('registerSchema', () => {
  test('trims the name, collapses spaces and lower-cases the email', () => {
    const parsed = registerSchema.parse({ ...valid, name: '  Budi    Santoso ', email: ' Budi@Example.COM ' })
    assert.equal(parsed.name, 'Budi Santoso')
    assert.equal(parsed.email, 'budi@example.com')
  })

  test('rejects a name that is too short, only spaces, too long or looks like an email', () => {
    for (const name of ['ab', '     ', 'a'.repeat(51), 'budi@example.com']) {
      assert.equal(registerSchema.safeParse({ ...valid, name }).success, false, name)
    }
  })

  test('rejects an invalid email', () => {
    for (const email of ['budi', 'budi@', '@example.com', '']) {
      assert.equal(registerSchema.safeParse({ ...valid, email }).success, false, email)
    }
  })

  test('requires a password of 8 to 128 characters', () => {
    assert.equal(registerSchema.safeParse({ ...valid, password: '1234567' }).success, false)
    assert.equal(registerSchema.safeParse({ ...valid, password: '12345678' }).success, true)
    assert.equal(registerSchema.safeParse({ ...valid, password: 'a'.repeat(129) }).success, false)
  })
})

describe('loginSchema and updateProfileSchema', () => {
  test('login requires both fields', () => {
    assert.equal(loginSchema.safeParse({ identifier: '  ', password: 'x' }).success, false)
    assert.equal(loginSchema.safeParse({ identifier: 'budi', password: '' }).success, false)
  })

  test('profile update works without a password change but rejects a short new password', () => {
    const profile = { name: valid.name, email: valid.email }
    assert.equal(updateProfileSchema.safeParse(profile).success, true)
    assert.equal(updateProfileSchema.safeParse({ ...profile, newPassword: '123' }).success, false)
  })
})
