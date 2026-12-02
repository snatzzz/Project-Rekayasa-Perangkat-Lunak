import { test } from 'node:test'
import assert from 'node:assert/strict'
import { escapeCsvField, servicesToCsv } from './serviceCsv.ts'
import type { ServiceHistory } from '../types/index.ts'

const mk = (over: Partial<ServiceHistory>): ServiceHistory => ({
  id: 1, motorcycleId: 1, serviceType: 'Ganti Oli', serviceDate: '2026-01-10T00:00:00.000Z',
  mileage: 1000, cost: 80000, notes: null, createdAt: '2026-01-10T00:00:00.000Z', ...over,
})

test('escape: teks biasa tidak diubah', () => {
  assert.equal(escapeCsvField('Ganti Oli'), 'Ganti Oli')
})
test('escape: koma dibungkus kutip', () => {
  assert.equal(escapeCsvField('oli, busi'), '"oli, busi"')
})
test('escape: kutip ganda digandakan', () => {
  assert.equal(escapeCsvField('ukuran 14" ban'), '"ukuran 14"" ban"')
})
test('escape: newline dibungkus kutip', () => {
  assert.equal(escapeCsvField('baris1\nbaris2'), '"baris1\nbaris2"')
  assert.equal(escapeCsvField('a\r\nb'), '"a\r\nb"')
})
test('escape: awalan formula diberi kutip tunggal', () => {
  assert.equal(escapeCsvField('=SUM(A1:A2)'), "'=SUM(A1:A2)")
  assert.equal(escapeCsvField('+1'), "'+1")
  assert.equal(escapeCsvField('-1'), "'-1")
  assert.equal(escapeCsvField('@cmd'), "'@cmd")
})
test('escape: formula berkoma diberi kutip tunggal lalu dibungkus', () => {
  assert.equal(escapeCsvField('=HYPERLINK("x","y")'), `"'=HYPERLINK(""x"",""y"")"`)
})
test('escape: tanda formula di tengah teks tidak diubah', () => {
  assert.equal(escapeCsvField('a=b'), 'a=b')
})
test('csv: header dan baris dengan CRLF', () => {
  const csv = servicesToCsv([mk({})])
  assert.equal(csv, 'Jenis Servis,Tanggal,Kilometer,Biaya,Catatan\r\nGanti Oli,2026-01-10,1000,80000,')
})
test('csv: catatan null menjadi kosong, catatan berisiko di-escape', () => {
  const csv = servicesToCsv([mk({ notes: '=cmd|x' }), mk({ id: 2, serviceType: 'Busi, iridium' })])
  const lines = csv.split('\r\n')
  assert.equal(lines.length, 3)
  assert.ok(lines[1].endsWith(",'=cmd|x"))
  assert.ok(lines[2].startsWith('"Busi, iridium",'))
})
test('csv: daftar kosong hanya header', () => {
  assert.equal(servicesToCsv([]), 'Jenis Servis,Tanggal,Kilometer,Biaya,Catatan')
})
