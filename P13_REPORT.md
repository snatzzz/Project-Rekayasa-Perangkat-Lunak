# Laporan P13 — Project Review, Finding Bug, Fixing Bug, Small Features

## 1. Ringkasan

Tugas P13: meninjau proyek secara menyeluruh, menemukan bug nyata, memperbaikinya, dan menambah fitur kecil.

| Target ([docs/P13_PLAN.md](docs/P13_PLAN.md)) | Hasil |
|---|---|
| ≥ 10 bug nyata, bisa direproduksi | **18 bug Must** (2 High, 16 Medium) + 4 temuan tambahan dari uji UI = 22 |
| Bug Medium ke atas diperbaiki + test regresi | 18 dari 18 diperbaiki; test regresi dibuktikan gagal sebelum perbaikan untuk bug API |
| 3 fitur kecil | A pencarian/urut, B ringkasan biaya, C ekspor CSV |
| Test ≥ 300 | **354** (API 317 + web 37), semua lulus |
| CI hijau, E2E Preview lulus | CI hijau; E2E API 29/29; uji UI Playwright 79/79 |
| Bukti | folder `Project-FullAi/docs/p13/evidence/`, `issues.md` (BUG-024..041), 18 GitHub Issues |

## 2. Alur Kerja

```
v1.2_dev (dari main) ─► Wave 1: 4 reviewer read-only ─► triage (53 temuan → 18 Must)
   ─► 18 GitHub Issues (#1–#18) ─► Wave 3: 5 agen paralel (worktree) ─► merge
   ─► Preview ─► Playwright ─► 4 temuan baru diperbaiki ─► Preview ─► 79/79
```

- Review: 4 reviewer (API 14 temuan, Web 15, Keamanan 9, Test/CI/Dokumen 15) = 53 temuan mentah. Triage: 18 Must, 16 Should, sisanya Backlog/Manual. Rincian di [docs/P13_FINDINGS.md](docs/P13_FINDINGS.md).
- Perbaikan: satu bug satu commit `fix(...)` dengan `Fixes #N`, dikerjakan 5 agen paralel (API-1, API-2, Web-1, Web-2, CI/Docs), lalu digabung ke `v1.2_dev`.

## 3. Bug yang Diperbaiki

Detail ada di [issues.md](issues.md) bagian 12 (BUG-024..041). Issue GitHub: nomor Issue = nomor P13-NN.

| Issue | Sev | Masalah | Perbaikan | Commit |
|---|---|---|---|---|
| [#1](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/1) | High | 500 pada request pertama setelah cold start | Cabang adapter TiDB yang tak pernah jalan dihapus; URL TLS + timeout; init error → 503 | `89eb4ad` |
| [#2](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/2) | High | `intervalDays` tanpa batas → endpoint motor 500 permanen | `.max(3650)` + guard tanggal tidak valid | `dec5734` |
| [#3](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/3) | Med | Tanpa batas input; `DELETE /motorcycles/1abc` menghapus motor 1 | Batas schema + helper `parseId` di 16 handler | `48bd83b` |
| [#4](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/4) | Med | `null`/`false` → tanggal 1970, `cost` `null` → 0 | Guard pada semua kolom tanggal dan angka | `4548020` |
| [#5](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/5) | Med | Dashboard "terdekat" hanya urut km | Urut peringkat status lalu fraksi interval | `86910a0` |
| [#6](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/6) | Med | Servis bertanggal mundur memundurkan jadwal | Sinkron hanya bila tidak lebih lama | `f90e5a3` |
| [#7](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/7) | Med | Servis "a" mereset "Ganti Oli" | Pencocokan ternormalisasi per kata | `3e5c0ce` |
| [#8](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/8) | Med | "memanas", "mengerem", "menarik" tak dikenali | Kata kunci bentuk kata kerja | `d090f97` |
| [#9](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/9) | Med | Penulisan multi-langkah tidak atomik | `$transaction`; `updateMany` bersyarat untuk km (409 bila kalah balapan) | `4bd0112`, `155cb3a` |
| [#10](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/10) | Med | Gagal muat tampil "Belum ada motor" | Skeleton, banner error + "Coba lagi" | `78ee56a`, `e87ba12` |
| [#11](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/11) | Med | Respons basi menimpa data; muat ulang ganda | Guard request-id; efek bergantung pada id | `389ec02` |
| [#12](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/12) | Med | Teks panjang merusak layout | `break-words`/`min-w-0`, `maxLength` | `c68a7fa`, `8120e87`, `fd8fa6c` |
| [#13](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/13) | Med | Navbar meluap di 375 px | `truncate` + tombol ikon di mobile | `c17caa5`, `e87ba12` |
| [#14](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/14) | Med | Hasil rekomendasi basi | Reset saat ganti motor/cari; chip disabled saat loading | `81ad857` |
| [#15](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/15) | Med | Selisih km `+-1,500 KM` | `formatKmDelta`, anomali ditandai | `977d175` |
| [#16](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/16) | Med | Aksesibilitas dasar | Fokus/trap modal, label terhubung, drawer tertutup tak fokus, toast `role=status` | `4ba793f`, `57307e8`, `9a61fd3` |
| [#17](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/17) | Med | CI tidak jalan untuk `main` | `main` + concurrency + timeout + lint web + audit non-blocking | `d300add` |
| [#18](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/issues/18) | Med | Dokumen usang/tidak jujur | Angka, tautan, Node ≥ 22, SEC-001, `terminal-test.html` dipindah ke `docs/demo/` | `49956ba`, `301b323` |

Tambahan di luar daftar: web menampilkan pesan terbaca untuk respons non-JSON (`60c4bd0`).

### Temuan dari uji UI Playwright (ditemukan dan diperbaiki setelah merge)

| Temuan | Commit |
|---|---|
| Label di modal "Motor Baru" tidak terhubung ke input | `9a61fd3` |
| Dropdown motor melebar sampai 2764 px di desktop untuk nama panjang; Navbar selalu "Belum ada motor" saat loading/error | `e87ba12` |
| Textarea catatan servis tanpa `maxLength` | `8120e87` |
| Judul nama motor di Dashboard melebar (flex item tanpa `min-w-0`) | `fd8fa6c` |

Keempatnya adalah celah dari perbaikan sebelumnya (#12, #13, #16) yang hanya terlihat lewat uji browser nyata; unit test tidak menangkapnya.

## 4. Fitur Kecil

Semua di Riwayat Servis, tanpa library baru, tanpa perubahan DB/API. Logika berupa fungsi murni di `apps/web/src/utils/` dengan test.

| Fitur | Isi | Test | Commit |
|---|---|---|---|
| A | Pencarian (jenis servis/catatan) + urut tanggal/biaya/km, naik/turun | 10 | `81f67a2` |
| B | Ringkasan biaya: total, tahun ini, rata-rata per servis | 9 | `b7ebb42` |
| C | Ekspor CSV (hasil yang sedang tampil); sel berawalan `= + - @` diberi tanda kutip tunggal untuk mencegah formula injection | 10 | `2d1b6d7` |

Terbukti di browser (Playwright, 22 cek): kartu ringkasan Rp 225.000 / Rp 200.000 (tahun ini) / Rp 75.000, lima urutan, pencarian, dan file CSV hasil unduhan berisi header dan baris yang benar.

## 5. Verifikasi

| Pemeriksaan | Hasil |
|---|---|
| Test API (`npm test` di `apps/api`) | **317/317** (awal P13: 265) |
| Test web (`npm test` di `apps/web`) | **37/37** (baru) |
| Total test | **354** |
| Build API, build web | Sukses |
| Lint web | 1 warning lama (`services/api.ts:20`), tidak ada yang baru |
| CI run [46873137892](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/actions/runs/46873137892) pada `42c01d0` | `test` → `build` → `deploy-preview`, semua sukses |
| Preview | Web https://smart-motorcycle-j7szmbpjv-san-19a3.vercel.app · API https://smart-motorcycle-caikjwsmz-san-19a3.vercel.app |
| E2E API Preview (`e2e-preview.mjs`) | **29/29** |
| Uji UI Playwright Preview | **79/79** (run 1: 75/79, run 2: 78/79, run 3: 79/79) |

Test web dijalankan lewat runner `tsx` milik API (`node --import tsx --test`), tanpa library baru. Test regresi untuk bug API dibuktikan gagal sebelum perbaikan oleh agen pengerja (bukti dilaporkan di handoff: mis. #3 72 test gagal, #2 `RangeError`, #5/#6/#7/#8 masing-masing 2–4 test gagal).

## 6. Evidence

Folder [`Project-FullAi/docs/p13/evidence/`](Project-FullAi/docs/p13/evidence/):

| Isi | Membuktikan |
|---|---|
| `ui-preview.mjs`, `ui-preview.txt`, `s1-*` … `s8-*` | Run 1 (75/79): temuan sebelum perbaikan lanjutan |
| `after/` | Run 2 (78/79): 3 dari 4 temuan terbukti sembuh; sisa 1 (Dashboard) |
| `final/` | Run 3 (**79/79**) pada `42c01d0` |
| `s8-export-*.csv` | Hasil unduhan fitur C |

Skrip menerima target lewat `PREVIEW_WEB` dan `PREVIEW_API`, memblokir request ke host production (hasil: 0 request), dan menghapus semua data uji di akhir (sisa data = 0). Tidak ada secret di folder ini (dipindai).

## 7. Keterbatasan (jujur)

- **Cold start (#1) belum terbukti sembuh.** Dugaan penyebabnya kuat (adapter tak cocok, tanpa TLS URL/timeout) tetapi tidak dikonfirmasi dengan log Vercel, dan cold start tidak bisa dipaksa. Tiga GET berurutan di Preview 0,5–1,7 dtk tanpa 500, itu bukan bukti. Tidak ada retry; 503 menjadi sinyal untuk mencoba lagi.
- Uji UI hanya Chromium, dan atribut/perilaku ARIA saja: **pembaca layar tidak diuji**.
- Hanya logika murni web yang punya test otomatis; perilaku komponen (fokus, race, layout) dibuktikan lewat skrip Playwright manual, belum masuk CI.
- Perbaikan CI (#17) sudah ada di workflow, tetapi berjalan untuk `main` baru terbukti saat `main` diperbarui.
- Edit servis yang menaikkan km tetap tidak membuat catatan km (bagian F-4); input angka belum bisa dikosongkan (F-7).
- Web belum menangani khusus 409 (km) dan 503; pesan dari API tampil lewat toast.

## 8. Backlog (tidak dikerjakan)

- 16 temuan Should (Low): lihat [docs/P13_FINDINGS.md](docs/P13_FINDINGS.md) bagian 2.
- Tanpa autentikasi/rate limit (risiko diterima, kini terdokumentasi di `SECURITY_REVIEW`).
- Tugas manual pemilik: IP access list TiDB dan user DB berhak minimal.
- Pin action ke SHA, video demo 29 MB di git, keputusan aturan skor (DUE = −25).

## 9. Catatan Proses

- Worktree agen sempat berbasis commit yang salah; setiap agen diwajibkan memeriksa dan mereset ke `5d87840`.
- Dua konflik merge (`dashboard.controller.ts`, `ServicesPage.tsx`) berupa tambahan berdampingan, diselesaikan dengan mempertahankan keduanya. Dua test API-2 gagal setelah merge karena belum meniru `$transaction` milik API-1; test disesuaikan (`defca31`), kode produksi tidak berubah.
- `CLAUDE.md` dan `docs/PROJECT_CONTEXT.md` sengaja tidak di-commit, sesuai instruksi pemilik.
- Tidak ada file yang dihapus; `terminal-test.html` dipindah dengan `git mv`.
