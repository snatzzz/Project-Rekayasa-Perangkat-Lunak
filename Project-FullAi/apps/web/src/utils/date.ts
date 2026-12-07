// <input type="date"> works with the user's LOCAL calendar date (YYYY-MM-DD).
// `toISOString().split('T')[0]` gives the UTC date instead, which is "yesterday"
// between 00:00 and 07:00 WIB.
export function toDateInputValue(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// Today's date is sent as the current moment so a record made today sorts after
// records created earlier today; `new Date('YYYY-MM-DD')` would stamp 00:00 UTC.
// Past dates keep the previous behaviour (00:00 UTC of that date).
export function dateInputToISOString(value: string): string {
  return value === toDateInputValue() ? new Date().toISOString() : new Date(value).toISOString()
}

// Buka kalender bawaan browser saat kolom tanggal diklik. Tanpa ini, kalender hanya muncul lewat ikon kecil
// dan format tampilan mengikuti bahasa browser (mis. mm/dd/yyyy). Aman dipanggil di browser lama.
export function openDatePicker(input: { showPicker?: () => void }): void {
  try {
    input.showPicker?.()
  } catch {
    // showPicker gagal (mis. kolom nonaktif atau tanpa interaksi pengguna): kolom tetap bisa diisi manual.
  }
}
