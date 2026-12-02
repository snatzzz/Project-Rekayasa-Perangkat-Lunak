import type { ServiceHistory } from '../types/index.js'

export type ServiceSortKey = 'date' | 'cost' | 'mileage'
export type SortDirection = 'asc' | 'desc'

// Cari di jenis servis dan catatan (case-insensitive). Query kosong = semua.
export function filterServices(services: ServiceHistory[], query: string): ServiceHistory[] {
  const q = query.trim().toLowerCase()
  if (!q) return services
  return services.filter(
    (s) => s.serviceType.toLowerCase().includes(q) || (s.notes ?? '').toLowerCase().includes(q)
  )
}

// Mengembalikan salinan terurut; input tidak diubah. Urutan sama stabil (Array.sort stabil).
export function sortServices(
  services: ServiceHistory[],
  key: ServiceSortKey,
  direction: SortDirection
): ServiceHistory[] {
  const value = (s: ServiceHistory) =>
    key === 'date' ? new Date(s.serviceDate).getTime() : key === 'cost' ? s.cost : s.mileage
  const sign = direction === 'asc' ? 1 : -1
  return [...services].sort((a, b) => (value(a) - value(b)) * sign)
}

export function filterAndSortServices(
  services: ServiceHistory[],
  query: string,
  key: ServiceSortKey,
  direction: SortDirection
): ServiceHistory[] {
  return sortServices(filterServices(services, query), key, direction)
}
