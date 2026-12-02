# P13 — Hasil Project Review (Wave 1) dan Triage

Sumber: 4 reviewer read-only pada `v1.2_dev` (HEAD `67fe4b9`): API (14 temuan), Web (15), Keamanan (9), Test/CI/Dokumen (15).
Total mentah 53 → setelah digabung **18 Must**, **16 Should**, dan sisanya Backlog/Manual.
Semua temuan Must punya langkah reproduksi yang sudah dijalankan reviewer (skrip tsx atau uji di Preview).

## 1. Must — diperbaiki di P13 (diusulkan menjadi GitHub Issues)

| ID | Sev | Temuan | Sumber | Lapisan |
|---|---|---|---|---|
| P13-01 | High | **500 saat cold start.** Cabang adapter TiDB tak pernah jalan (versi adapter tidak cocok dengan Prisma 5), fallback tanpa TLS URL, retry, atau timeout. Gejala direproduksi 3 kali di Preview | R-API-02, R-SEC-08, R-WEB (observasi), R-TCD-13 | API |
| P13-02 | High | **`intervalDays` tanpa batas atas.** Nilai ≈ 10⁸ ke atas membuat tanggal tidak valid → `RangeError`; baris tersimpan lalu dashboard/health-score/maintenance motor itu 500 terus | R-API-01 | API |
| P13-03 | Med | **Tidak ada batas input** (string > 191, notes > 64 KB, angka > INT, tanggal ekstrem, ID `1abc`/`99999999999`) → 500 atau salah sasaran (`DELETE /motorcycles/1abc` menghapus motor 1) | R-API-07, R-API-10, R-SEC-03, R-SEC-04, R-WEB-04, F-5 | API + web |
| P13-04 | Med | **Coercion diam-diam:** `serviceDate`/`lastServiceDate` `null`/`false` → 1970-01-01; `cost` `null`/`""` → 0; `intervalKm: true` → 1 | R-API-03 | API |
| P13-05 | Med | **Dashboard "maintenance terdekat"** diurutkan hanya dari sisa km; item DUE 2 hari bisa terbuang dari 3 teratas | R-API-04 | API |
| P13-06 | Med | **Servis bertanggal mundur memundurkan jadwal** maintenance (create tanpa guard "lebih baru", beda dengan update) | R-API-05, L8 | API |
| P13-07 | Med | **Pencocokan jenis servis ↔ jadwal** memakai `includes` dua arah tanpa batas kata ("a" mereset "Ganti Oli") | R-API-06 | API |
| P13-08 | Med | **Rekomendasi gagal mengenali bentuk umum** ("memanas", "mengerem", "menarik") | R-API-08 | API |
| P13-09 | Med | **Penulisan multi-langkah tidak atomik** (`updateMotorcycle`, `createService`, `addMileageRecord` + race check-then-act) | R-API-09, F-4 | API |
| P13-10 | Med | **Gagal memuat daftar motor tampil sebagai "belum ada motor"**; state `error`/`loading` tidak pernah dirender | R-WEB-01 | Web |
| P13-11 | Med | **Respons basi menimpa data motor aktif** saat berganti motor cepat; mutasi memuat ulang dua kali | R-WEB-02, R-WEB-14 | Web |
| P13-12 | Med | **Teks panjang tanpa spasi merusak layout** (scroll horizontal 2734 px) + input tanpa `maxLength` | R-WEB-03, R-WEB-04 | Web |
| P13-13 | Med | **Navbar meluap di 375 px**; tombol "Motor Baru" keluar layar | R-WEB-05 | Web |
| P13-14 | Med | **Hasil rekomendasi basi** tetap tampil setelah ganti motor/gagal; chip contoh tidak `disabled` saat loading | R-WEB-06 | Web |
| P13-15 | Med | **Selisih km tampil `+-1,500 KM`** dan `+0 KM` | R-WEB-07, F-3 (tampilan) | Web |
| P13-16 | Med | **Aksesibilitas dasar:** fokus tidak masuk modal, label tak terhubung ke input, drawer tertutup masih bisa difokus, toast tanpa `aria-live` | R-WEB-08 | Web |
| P13-17 | Med | **CI tidak berjalan untuk `main`** (production); tanpa `concurrency`/`timeout`; lint web dan audit tidak dijalankan | R-TCD-01, -06, -07 | CI |
| P13-18 | Med | **Dokumen tidak jujur/usang:** "48 test" (kenyataan 265), tautan `DEMO_SCRIPT.md` putus, Node ≥ 20 salah (butuh ≥ 22), `SECURITY_REVIEW` masih "hanya localhost", `terminal-test.html` ber-teks "ALL 48 TESTS PASSED" ikut tersaji di production | R-TCD-02, -03, -04, -10, R-SEC-01 (dokumen), R-SEC-09 | Docs |

## 2. Should — diperbaiki bila waktu cukup (Low, murah)

| Temuan | Sumber |
|---|---|
| Format angka seragam `id-ID` (`formatKm`) — sekaligus dasar fitur A/B/C | R-WEB-09 |
| Simpan ulang tidak menulis ulang tanggal yang tidak berubah | R-WEB-10 |
| Pesan error ramah (JSON rusak / jaringan putus) | R-WEB-11 |
| "Servis Sekarang" mengisi jenis servis dari kartu | R-WEB-12 |
| Motor aktif bertahan setelah reload (`localStorage`, try/catch) | R-WEB-13 |
| `<html lang="id">`; warna merah hanya pada nilai yang terlewat | R-WEB-15 |
| `isDev` fail-open → `=== 'development'`; `app.disable('x-powered-by')` | R-SEC-08 |
| Log `console.error` hanya untuk 5xx; pesan Zod tanpa `:` di depan | R-API-14 |
| `.gitignore`: `.vercel/`, `.env.*` | R-SEC-05 |
| Header anti-clickjacking di `apps/web/vercel.json` | R-SEC-07 |
| `deleteService` menyinkronkan jadwal; `PUT {}` → 400 | R-API-11 |
| Batas `take` pada daftar motor/servis/km | R-API-12 |
| Pengaman `seed.ts` (tolak DB online) | R-TCD-15 |
| `progressPercent` mempertimbangkan waktu | R-API-13 |
| Smoke test `curl` setelah deploy Preview; URL lewat `env:` bukan disisipkan ke shell | R-TCD-08 |
| Test untuk cabang tak tercakup (404 dashboard, tanggal masa depan di update maintenance, 503 init error) | R-TCD-13 |

## 3. Backlog / Keputusan Manual Pemilik

| Temuan | Alasan tidak dikerjakan |
|---|---|
| Tanpa autentikasi/rate limit (R-SEC-01, F-2 CORS) | Risiko diterima untuk proyek kelas; hanya dokumentasi yang diperbaiki (P13-18) |
| Pin action ke SHA, pin Vercel CLI persis (R-SEC-06) | Risiko rendah; dicatat |
| Video demo 29 MB di git (R-TCD-09), aset template tak terpakai, `playwright` di root (R-TCD-11/12) | Pemilik meminta tidak ada file dihapus |
| IP access list TiDB + user DB berhak minimal (R-SEC-02) | Dilakukan pemilik di TiDB Cloud |
| L10 zona UTC negatif | Tidak bisa direproduksi di UI; terbukti dari kode, dikerjakan bila sempat bersama R-WEB-10 |
| Perubahan aturan skor (DUE = −25) (R-API-13 bagian teks) | Keputusan aturan bisnis pemilik |

## 4. Dampak ke Rencana

1. Test web: fungsi murni baru di `apps/web/src/utils/` (`format.ts`, `date.ts`, hitung biaya, CSV, filter/urut) dites lewat runner api (`tsx`), tanpa library — sekaligus menutup R-TCD-05.
2. Pengelompokan kerja agar paralel tanpa bentrok: **API-1** (P13-01–04, 09), **API-2** (P13-05–08), **Web-1** (P13-10–14), **Web-2** (P13-15–16 + fitur A/B/C), **CI/Docs** (P13-17–18).
3. Estimasi: perbaikan Must + fitur ≈ 3–4 jam kerja agen paralel (lebih panjang dari rencana awal 90 mnt karena Must = 18 bug).
