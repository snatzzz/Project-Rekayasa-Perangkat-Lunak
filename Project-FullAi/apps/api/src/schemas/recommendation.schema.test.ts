import assert from 'node:assert/strict'
import { test } from 'node:test'
import { recommendationSchema } from './recommendation.schema.js'

test('accepts valid complaint', () => {
  const result = recommendationSchema.safeParse({
    complaint: 'motor terasa bergetar parah',
  })
  assert.equal(result.success, true)
})

test('rejects complaint shorter than 3 characters after trimming', () => {
  const result = recommendationSchema.safeParse({
    complaint: '   ab   ',
  })
  assert.equal(result.success, false)
})

test('BUG: rejects complaint longer than 500 characters', {
  todo: 'BUG: recommendationSchema has no max(500) rule; complaints of 501+ characters are accepted',
}, () => {
  const longText = 'a'.repeat(501)
  const result = recommendationSchema.safeParse({
    complaint: longText,
  })
  assert.equal(result.success, false)
})

test('accepts complaint of exactly 3 characters (lower boundary)', () => {
  const result = recommendationSchema.safeParse({
    complaint: 'abc',
  })
  assert.equal(result.success, true)
})

test('rejects complaint of exactly 2 characters (just below minimum)', () => {
  const result = recommendationSchema.safeParse({
    complaint: 'ab',
  })
  assert.equal(result.success, false)
})

test('trims surrounding whitespace from complaint', () => {
  const result = recommendationSchema.safeParse({
    complaint: '  motor mogok  ',
  })
  assert.equal(result.success, true)
  if (result.success) {
    assert.equal(result.data.complaint, 'motor mogok')
  }
})

test('rejects empty complaint', () => {
  const result = recommendationSchema.safeParse({
    complaint: '',
  })
  assert.equal(result.success, false)
})

test('rejects missing complaint field', () => {
  const result = recommendationSchema.safeParse({})
  assert.equal(result.success, false)
})

test('rejects non-string complaint such as a number or null', () => {
  const resultNumber = recommendationSchema.safeParse({
    complaint: 123,
  })
  assert.equal(resultNumber.success, false)

  const resultNull = recommendationSchema.safeParse({
    complaint: null,
  })
  assert.equal(resultNull.success, false)
})

test('accepts complaint of exactly 500 characters (upper boundary)', () => {
  const result = recommendationSchema.safeParse({
    complaint: 'a'.repeat(500),
  })
  assert.equal(result.success, true)
})
