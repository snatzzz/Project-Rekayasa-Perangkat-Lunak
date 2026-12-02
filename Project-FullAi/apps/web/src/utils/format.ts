// Selisih kilometer antar catatan: "+500 KM", "-1.500 KM" (anomali), "Tidak berubah".
export function formatKmDelta(n: number): string {
  if (n === 0) return 'Tidak berubah'
  const abs = Math.abs(n).toLocaleString('id-ID')
  return n > 0 ? `+${abs} KM` : `-${abs} KM`
}
