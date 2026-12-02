import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filterServices, sortServices, filterAndSortServices } from './serviceFilter.ts'
import type { ServiceHistory } from '../types/index.ts'

const mk = (id: number, serviceType: string, serviceDate: string, mileage: number, cost: number, notes: string | null = null): ServiceHistory => ({
  id, motorcycleId: 1, serviceType, serviceDate, mileage, cost, notes, createdAt: serviceDate,
})
const data = [
  mk(1, 'Ganti Oli', '2026-01-10T00:00:00.000Z', 1000, 80000, 'Oli SPX2 di AHASS'),
  mk(2, 'Servis CVT', '2026-03-05T00:00:00.000Z', 3000, 250000),
  mk(3, 'Ganti Busi', '2025-12-20T00:00:00.000Z', 500, 40000, 'busi iridium'),
]
const ids = (l: ServiceHistory[]) => l.map((s) => s.id)

test('filter: query kosong atau spasi mengembalikan semua', () => {
  assert.deepEqual(ids(filterServices(data, '')), [1, 2, 3])
  assert.deepEqual(ids(filterServices(data, '   ')), [1, 2, 3])
})
test('filter: cocok pada jenis servis tanpa peduli huruf besar/kecil', () => {
  assert.deepEqual(ids(filterServices(data, 'ganti')), [1, 3])
  assert.deepEqual(ids(filterServices(data, 'CVT')), [2])
})
test('filter: cocok pada catatan', () => {
  assert.deepEqual(ids(filterServices(data, 'ahass')), [1])
  assert.deepEqual(ids(filterServices(data, 'IRIDIUM')), [3])
})
test('filter: tanpa hasil dan catatan null tidak error', () => {
  assert.deepEqual(filterServices(data, 'zzz'), [])
})
test('sort: tanggal naik dan turun', () => {
  assert.deepEqual(ids(sortServices(data, 'date', 'asc')), [3, 1, 2])
  assert.deepEqual(ids(sortServices(data, 'date', 'desc')), [2, 1, 3])
})
test('sort: biaya naik dan turun', () => {
  assert.deepEqual(ids(sortServices(data, 'cost', 'asc')), [3, 1, 2])
  assert.deepEqual(ids(sortServices(data, 'cost', 'desc')), [2, 1, 3])
})
test('sort: kilometer naik dan turun', () => {
  assert.deepEqual(ids(sortServices(data, 'mileage', 'asc')), [3, 1, 2])
  assert.deepEqual(ids(sortServices(data, 'mileage', 'desc')), [2, 1, 3])
})
test('sort: tidak mengubah array asli', () => {
  const copy = ids(data)
  sortServices(data, 'cost', 'desc')
  assert.deepEqual(ids(data), copy)
})
test('sort: nilai sama menjaga urutan awal (stabil)', () => {
  const same = [mk(1, 'A', '2026-01-01T00:00:00Z', 100, 5), mk(2, 'B', '2026-01-02T00:00:00Z', 200, 5)]
  assert.deepEqual(ids(sortServices(same, 'cost', 'desc')), [1, 2])
})
test('filterAndSort: gabungan', () => {
  assert.deepEqual(ids(filterAndSortServices(data, 'ganti', 'cost', 'desc')), [1, 3])
})
