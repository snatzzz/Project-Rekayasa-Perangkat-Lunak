# P13 Plan — Project Review, Finding Bug, Fixing Bug, Small Features

Tugas: *Permasalahan-permasalahan · Project review · Add: Finding Bug, Fixing Bug, Add small features.*
Dasar: rilis `V1.2` / `main` (`cefa52b`), 265 unit test hijau, production + Preview live.

## 1. Tujuan dan Definition of Done

1. **Project review:** seluruh proyek (kode API, kode web, test, CI, dokumen, keamanan) ditinjau sistematis, hasilnya tercatat.
2. **Finding bug:** ≥ 10 temuan **nyata dan bisa direproduksi** (dari review + uji UI + uji batas input), masing-masing punya langkah reproduksi.
3. **Fixing bug:** semua temuan severity Medium ke atas diperbaiki minimal + test regresi; sisanya dicatat sebagai backlog yang jujur.
4. **Small features:** 3 fitur kecil, rule-based, tanpa library baru dan tanpa migrasi DB.
5. Bukti: unit test ≥ 300 dan semuanya lulus, CI hijau, E2E Preview lulus, `P13_REPORT.md`, `issues.md` diperbarui, folder `Project-FullAi/docs/p13/evidence/`.
6. Branch: `v1.2_dev` (dari `main`) → rilis `V1.3`.

## 2. Wave 0 — Setup (~15 mnt)

1. Buat `v1.2_dev` dari `main`; tambahkan trigger CI + guard Vercel (`deploymentEnabled`) untuk `v1.2_dev`, pola yang sama dengan P12.
2. Bangun ulang graphify (`graphify update`) setelah pindah folder P12.
3. Verifikasi identitas (3 cek) sebelum commit pertama.

## 3. Wave 1 — Project Review (~60 mnt, 4 reviewer paralel, read-only)

| Area | Isi tinjauan | Keluaran |
|---|---|---|
| API | Alur request tiap endpoint, aturan bisnis (km, servis↔maintenance, health score), konsistensi error/respons, transaksi | Daftar temuan + file:line |
| Web | 6 halaman: validasi form, state loading/kosong/error, aksesibilitas dasar, tampilan mobile, perilaku tombol hapus/ubah | Daftar temuan + langkah reproduksi |
| Keamanan | `/security-review`: input, CORS, header, error leak, `npm audit` kedua app, secret scan seluruh history | Temuan + severity |
| Test, CI, dokumen | Test lemah/duplikat, celah cakupan, workflow, tautan dokumen putus, file tak terpakai | Temuan + saran |

Titik awal temuan yang sudah diketahui (backlog P11/P12): F-3 km mundur, F-4 edit servis tanpa catatan km & tanpa transaksi, F-5 tanpa batas atas angka, F-6 urutan validasi rekomendasi, F-7 input angka tak bisa dikosongkan + `maxLength` keluhan, L10 geser tanggal zona UTC negatif, L8 aturan km servis lama vs baru tidak konsisten, `DEMO_SCRIPT.md` tertaut tapi hilang, 1 kali HTTP 500 pada cold start API Preview (perlu diselidiki, bisa jadi bug koneksi DB).

## 4. Wave 2 — Finding Bug aktif (~60 mnt)

1. **Uji UI end-to-end di Preview** dengan Playwright (sudah ada di `package.json` root): alur 6 fitur, termasuk input salah, kosong, dan batas.
2. **Uji batas input API:** angka sangat besar, Unicode/emoji, string sangat panjang, tanggal ekstrem, body kosong, ID tak valid pada semua endpoint (dari skrip `e2e-preview.mjs`).
3. **Selidiki 500 cold start:** cek log Vercel + perilaku koneksi Prisma/TiDB pada request pertama.
4. Semua temuan dicatat di `issues.md` (ID `BUG-024` dst.): judul, severity, langkah reproduksi, root cause. Setelah review, **GitHub Issues dibuat hanya setelah konfirmasi pemilik**.
5. Triage bersama pemilik: Must (Medium+), Should, Backlog.

## 5. Wave 3 — Fixing Bug (~90 mnt)

1. Satu bug = satu commit `fix(...)` + satu test regresi yang gagal sebelum perbaikan (dibuktikan).
2. Prioritas: temuan keamanan → integritas data (F-3, F-4, F-5) → UX (F-7, L10) → sisanya.
3. Aturan: perubahan minimal, tanpa refactor tak diminta, tanpa library baru; dua kali gagal pada bug yang sama → eskalasi.

## 6. Wave 4 — Small Features (~90 mnt, paralel di worktree)

Syarat: sederhana, bisa dijelaskan, memakai data yang sudah ada, tanpa tabel/kolom baru, tanpa library. Saran 3 fitur (pemilik memilih):

| # | Fitur | Isi | Alasan dipilih |
|---|---|---|---|
| A | **Pencarian & urutan Riwayat Servis** | Kolom cari (jenis servis/catatan), urut tanggal/biaya/km — di sisi web | Daftar servis terus bertambah; belum ada cara menemukan data |
| B | **Ringkasan biaya servis** | Total biaya, biaya tahun ini, rata-rata per servis — dihitung dari `cost` yang sudah ada | Data biaya sudah tersimpan tapi belum dimanfaatkan |
| C | **Ekspor riwayat servis ke CSV** | Tombol unduh, dibuat di browser tanpa library | Berguna untuk arsip/lampiran, kecil dan mudah diuji |
| D *(cadangan)* | Lencana jumlah maintenance Overdue/Due di Sidebar | Memakai ringkasan dashboard yang sudah ada | Pengingat terlihat dari semua halaman |

Tiap fitur: logika hitung/format ditaruh sebagai fungsi murni di `apps/web/src/utils/` agar mudah dites; bila perlu endpoint baru, pakai pola `routes → controllers → schemas → services` yang sama. Test baru ≥ 8 per fitur.

## 7. Wave 5 — Verifikasi dan Rilis (~60 mnt)

1. `npm test` (api) ≥ 300 lulus, `npm run build` api + web sukses.
2. Push `v1.2_dev` (setelah konfirmasi) → CI test → build → deploy Preview hijau.
3. E2E API Preview (skrip) + uji UI Playwright; screenshot evidence (oleh pemilik).
4. Review akhir: diff, secret scan, identitas commit, kejujuran evidence.
5. `P13_REPORT.md`, `issues.md` final, `Project-FullAi/docs/p13/evidence/`, perbarui `ARCHITECTURE.md` bila ada folder/endpoint baru.
6. Setelah konfirmasi: fast-forward `main`, buat `V1.3`, smoke test production **read-only**.

## 8. Risiko

| Risiko | Penanganan |
|---|---|
| Fitur kecil membesar (scope creep) | Maksimal 3 fitur; yang lain masuk backlog |
| Perbaikan merusak perilaku lama | Test regresi per bug; seluruh suite + E2E sebelum merge |
| Uji UI menulis ke DB production | Uji hanya ke Preview (DB `smart_motorcycle_preview`); production hanya read-only |
| Akun GitHub aktif berpindah (terjadi saat P12) | 3 cek identitas **dan rangkaian perintah berhenti otomatis** bila tidak cocok |
| Secret bocor di dokumen/evidence | Pindai sebelum commit; nilai host/user/token tidak pernah ditulis |

## 9. Langkah Manual Pemilik

1. Memilih 3 fitur (bagian 6) dan menyetujui triage bug (Wave 2).
2. Konfirmasi pembuatan GitHub Issues dan semua push (`v1.2_dev`, `main`, `V1.3`).
3. Screenshot bukti: Actions merah/hijau bila ada, Preview, daftar Issues.
