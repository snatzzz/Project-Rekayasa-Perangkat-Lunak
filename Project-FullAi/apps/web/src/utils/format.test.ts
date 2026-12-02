import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatKmDelta } from './format.ts'

test('formatKmDelta: selisih positif diberi tanda plus', () => {
  assert.equal(formatKmDelta(500), '+500 KM')
  assert.equal(formatKmDelta(1500), '+1.500 KM')
})

test('formatKmDelta: selisih negatif tanpa "+-"', () => {
  const out = formatKmDelta(-1500)
  assert.equal(out, '-1.500 KM')
  assert.ok(!out.includes('+-'))
})

test('formatKmDelta: nol menjadi "Tidak berubah" tanpa plus', () => {
  const out = formatKmDelta(0)
  assert.equal(out, 'Tidak berubah')
  assert.ok(!out.includes('+'))
})
