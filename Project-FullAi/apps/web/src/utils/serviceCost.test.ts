import { test } from 'node:test'
import assert from 'node:assert/strict'
import { summarizeServiceCost, formatRupiah } from './serviceCost.ts'
import type { ServiceHistory } from '../types/index.ts'

const mk = (id: number, serviceDate: string, cost: number): ServiceHistory => ({
  id, motorcycleId: 1, serviceType: 'X', serviceDate, mileage: 0, cost, notes: null, createdAt: serviceDate,
})
const now = new Date(2026, 5, 15)

test('summary: daftar kosong semua nol', () => {
  assert.deepEqual(summarizeServiceCost([], now), { total: 0, thisYear: 0, average: 0, count: 0 })
})
test('summary: total semua servis', () => {
  const s = summarizeServiceCost([mk(1, '2026-02-10T12:00:00', 100000), mk(2, '2025-02-10T12:00:00', 50000)], now)
  assert.equal(s.total, 150000)
})
test('summary: tahun ini hanya menghitung tahun berjalan', () => {
  const s = summarizeServiceCost([mk(1, '2026-02-10T12:00:00', 100000), mk(2, '2025-02-10T12:00:00', 50000), mk(3, '2026-05-01T12:00:00', 20000)], now)
  assert.equal(s.thisYear, 120000)
})
test('summary: tahun ini nol bila semua servis tahun lalu', () => {
  assert.equal(summarizeServiceCost([mk(1, '2025-06-01T12:00:00', 90000)], now).thisYear, 0)
})
test('summary: rata-rata per servis', () => {
  const s = summarizeServiceCost([mk(1, '2026-01-10T12:00:00', 100000), mk(2, '2026-01-11T12:00:00', 50000)], now)
  assert.equal(s.average, 75000)
  assert.equal(s.count, 2)
})
test('summary: rata-rata dibulatkan', () => {
  const s = summarizeServiceCost([mk(1, '2026-01-10T12:00:00', 10), mk(2, '2026-01-11T12:00:00', 10), mk(3, '2026-01-12T12:00:00', 11)], now)
  assert.equal(s.average, 10)
})
test('summary: biaya nol tetap dihitung dalam rata-rata', () => {
  const s = summarizeServiceCost([mk(1, '2026-01-10T12:00:00', 0), mk(2, '2026-01-11T12:00:00', 100)], now)
  assert.equal(s.average, 50)
})
test('formatRupiah: pemisah ribuan id-ID', () => {
  assert.equal(formatRupiah(1500000), 'Rp 1.500.000')
  assert.equal(formatRupiah(0), 'Rp 0')
})
test('formatRupiah: pecahan dibulatkan', () => {
  assert.equal(formatRupiah(1234.6), 'Rp 1.235')
})
