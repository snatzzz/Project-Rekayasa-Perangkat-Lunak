import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeNumberText, numberFromText, syncNumberText } from './numberField.ts'

test('normalizeNumberText: kolom boleh kosong dan "0" boleh diketik', () => {
  assert.equal(normalizeNumberText(''), '')
  assert.equal(normalizeNumberText('0'), '0')
})

test('normalizeNumberText: angka 0 di depan dibuang', () => {
  assert.equal(normalizeNumberText('012345'), '12345')
  assert.equal(normalizeNumberText('00'), '0')
  assert.equal(normalizeNumberText('0324234'), '324234')
  assert.equal(normalizeNumberText('0.5'), '0.5')
})

test('numberFromText: kosong dihitung 0, angka biasa apa adanya', () => {
  assert.equal(numberFromText(''), 0)
  assert.equal(numberFromText('23000'), 23000)
  assert.equal(numberFromText('0'), 0)
})

test('numberFromText: teks tidak valid tidak menjadi NaN', () => {
  assert.equal(numberFromText('abc'), 0)
  assert.equal(numberFromText('-'), 0)
})

test('syncNumberText: kolom kosong tidak berubah jadi "0" ketika nilai tetap 0', () => {
  assert.equal(syncNumberText('', 0), '')
  assert.equal(syncNumberText('0', 0), '0')
})

test('syncNumberText: nilai dari luar yang berbeda menimpa teks (reset atau isi data edit)', () => {
  assert.equal(syncNumberText('5000', 0), '0')
  assert.equal(syncNumberText('', 23000), '23000')
  assert.equal(syncNumberText('12', 12), '12')
})
