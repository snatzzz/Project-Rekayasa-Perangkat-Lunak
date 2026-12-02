import type { ServiceHistory } from '../types/index.js'

export interface ServiceCostSummary {
  total: number
  thisYear: number
  average: number
  count: number
}

export function formatRupiah(n: number): string {
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`
}

// Total biaya, biaya pada tahun `now`, dan rata-rata per servis (0 bila kosong).
export function summarizeServiceCost(
  services: ServiceHistory[],
  now: Date = new Date()
): ServiceCostSummary {
  const total = services.reduce((acc, s) => acc + s.cost, 0)
  const year = now.getFullYear()
  const thisYear = services
    .filter((s) => new Date(s.serviceDate).getFullYear() === year)
    .reduce((acc, s) => acc + s.cost, 0)
  const count = services.length
  return { total, thisYear, average: count === 0 ? 0 : Math.round(total / count), count }
}
