import test from 'node:test'
import assert from 'node:assert/strict'
import { getListStatus } from './listStatus.ts'

test('loading awal tanpa data bukan empty', () => {
  assert.equal(getListStatus({ loading: true, error: null, count: 0 }), 'loading')
})

test('error tanpa data bukan empty', () => {
  assert.equal(getListStatus({ loading: false, error: 'gagal', count: 0 }), 'error')
})

test('loading ulang setelah error tetap loading', () => {
  assert.equal(getListStatus({ loading: true, error: 'gagal', count: 0 }), 'loading')
})

test('tidak loading, tidak error, kosong = empty', () => {
  assert.equal(getListStatus({ loading: false, error: null, count: 0 }), 'empty')
})

test('data ada tetap ready walau sedang refresh atau error', () => {
  assert.equal(getListStatus({ loading: true, error: null, count: 2 }), 'ready')
  assert.equal(getListStatus({ loading: false, error: 'x', count: 2 }), 'ready')
})
