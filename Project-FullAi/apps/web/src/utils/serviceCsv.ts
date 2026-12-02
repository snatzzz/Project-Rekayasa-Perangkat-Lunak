import type { ServiceHistory } from '../types/index.js'

// Sel berawalan = + - @ (atau tab/CR) dianggap formula oleh spreadsheet; beri tanda kutip tunggal.
export function escapeCsvField(value: string): string {
  let v = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  if (/[",\r\n]/.test(v)) v = `"${v.replace(/"/g, '""')}"`
  return v
}

const HEADER = ['Jenis Servis', 'Tanggal', 'Kilometer', 'Biaya', 'Catatan']

export function servicesToCsv(services: ServiceHistory[]): string {
  const rows = services.map((s) => [
    escapeCsvField(s.serviceType),
    s.serviceDate.slice(0, 10),
    String(s.mileage),
    String(s.cost),
    escapeCsvField(s.notes ?? ''),
  ])
  return [HEADER.map(escapeCsvField), ...rows].map((r) => r.join(',')).join('\r\n')
}

// Unduh lewat Blob (BOM agar Excel membaca UTF-8). Hanya berjalan di browser.
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
