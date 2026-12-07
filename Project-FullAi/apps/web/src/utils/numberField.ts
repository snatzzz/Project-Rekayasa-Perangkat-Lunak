// Logika teks untuk input angka: kolom boleh dikosongkan, "0" boleh diketik, dan angka 0 di depan dibuang.

// Teks yang ditampilkan setelah pengguna mengetik. "" tetap "" (bisa dihapus), "05" menjadi "5", "0" tetap "0".
export function normalizeNumberText(raw: string): string {
  if (raw === '') return ''
  const stripped = raw.replace(/^(-?)0+(?=\d)/, '$1')
  return stripped
}

// Nilai angka untuk state form: kosong dihitung 0 (validasi form yang menolak/menerima 0 tetap berlaku).
export function numberFromText(text: string): number {
  if (text === '') return 0
  const n = Number(text)
  return Number.isFinite(n) ? n : 0
}

// Teks awal/hasil sinkron saat nilai dari luar berubah (reset form, isi data edit).
// Bila teks yang sedang tampil sudah bernilai sama, teks dipertahankan agar kolom kosong tidak berubah jadi "0".
export function syncNumberText(currentText: string, value: number): string {
  return numberFromText(currentText) === value ? currentText : String(value)
}
