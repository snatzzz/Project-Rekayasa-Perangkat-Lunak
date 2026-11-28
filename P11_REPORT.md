# P11 Report — Smart Motorcycle Health & Maintenance System

Laporan ini merangkum pekerjaan P11 pada branch `v1.0_dev`: perbaikan bug, pipeline CI/CD dengan skenario merah dan hijau, unit test, deployment Vercel Preview, dan pengujian E2E. Seluruh angka berasal dari `git log`, `gh run view`, dan output test yang bisa direproduksi.

---

## 1. Ringkasan

- **Perbaikan bug:** BUG-012 s.d. BUG-023 (12 bug) sudah diperbaiki dan memiliki regression test. BUG-001 (autentikasi database production) berstatus RESOLVED.
- **Unit test API:** 265 test, 265 lulus, 0 gagal (target dosen minimal 200).
- **CI P11** (`test` → `build` → `deploy-preview`) terbukti dalam dua arah:
  - Skenario merah (run #2): satu test gagal, pipeline berhenti di `test`, `build` dan `deploy-preview` tidak berjalan.
  - Skenario hijau (run #3): 265/265 lulus, `build` sukses, dan `deploy-preview` membuat deployment Vercel **Preview**.
- **E2E** terhadap API preview: 29/29 lulus.
- **Production:** pipeline P11 hanya membuat Preview dan tidak menimpa production. Database Preview terpisah dari database production.
- **Known issues:** temuan yang belum diperbaiki dicatat sebagai backlog di `issues.md` bagian 11.

---

## 2. Alur Branch

```mermaid
flowchart LR
  v10["v1.0<br/>baseline af90e9a"] --> dev["v1.0_dev<br/>pengembangan, test, CI"]
  dev -->|"tip hijau"| v11["V1.1<br/>release (belum dibuat)"]
```

| Branch | Peran | Catatan |
|---|---|---|
| `v1.0` | Baseline | `af90e9a`, sama dengan `origin/main` |
| `v1.0_dev` | Pengembangan: bugfix, unit test, CI P11 | Tempat pipeline berjalan |
| `V1.1` | Release | Dibuat dari tip `v1.0_dev` yang hijau. Belum dibuat. |

Push ke remote menunggu konfirmasi pemilik proyek.

---

## 3. Pemulihan Repo

Beberapa commit di riwayat `v1.0_dev` bermasalah dan sudah dipulihkan tanpa menulis ulang riwayat:

| Commit | Kejadian | Tindakan |
|---|---|---|
| `046a257` | Pesan "fix: initialize errorHandler message variable", tetapi isinya membatalkan validasi di 9 file API dan mengosongkan `issues.md` serta `recommendation.schema.test.ts` | Dipulihkan di `de6511b` dari `186e68e`, dengan inisialisasi `errorHandler` yang benar tetap dipertahankan |
| `fcbfcc9` | Gitlink yatim `Project-Rekayasa-Perangkat-Lunak` ikut ter-commit (clone lama dari `af90e9a`) | Dihapus dari index. Output graphify diabaikan `.gitignore`. |

Dampak perbaikan BUG-001 s.d. BUG-011 (`e46245e`) juga dicatat di `issues.md` bagian 5.

---

## 4. Pipeline CI/CD

**Lokasi workflow:** `.github/workflows/p11.yml` di root repo. Sebelumnya berada di `Project-FullAi/.github/workflows/p11.yml`, lalu dipindahkan di `0128879` karena GitHub hanya membaca `.github/` di root.

**Trigger:** `push` dan `pull_request` ke `v1.0_dev`.

```mermaid
flowchart LR
  push["push ke v1.0_dev"] --> test
  pr["pull_request ke v1.0_dev"] --> test
  test["test<br/>npm ci, prisma generate, npm test"] -->|gagal| stop(["pipeline berhenti"])
  test -->|lulus| build["build<br/>api + web"]
  build -->|"hanya push ke v1.0_dev"| deploy["deploy-preview<br/>Vercel Preview: api lalu web"]
```

**Aturan gating:**
1. `build` memiliki `needs: test`. Jika test gagal, `build` tidak berjalan.
2. `deploy-preview` memiliki `needs: build` dan `if` yang hanya mengizinkan `push` ke `v1.0_dev`. Pull request tidak pernah men-deploy.
3. Deploy dilakukan tanpa flag `--prod`, sehingga hanya membuat Preview.
4. API di-deploy lebih dulu. Web di-build dengan `VITE_API_URL` yang menunjuk ke API preview tersebut.
5. Auto-deploy Git Vercel dinonaktifkan untuk `v1.0_dev` lewat `vercel.json` di `Project-FullAi/apps/{api,web}` (`4069649`). Dengan begitu, hanya pipeline yang membuat preview.

**Pengerasan (`09153dd`):** token Vercel diberikan lewat environment dari GitHub Secrets, `permissions: contents: read`, dan action dinaikkan ke v5.

**Secrets yang dibutuhkan** (nama saja, nilainya tidak tercatat di repo): `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID_API`, `VERCEL_PROJECT_ID_WEB`.

**Riwayat perubahan CI:** `0128879` (pindah workflow dan gating deploy), `025cea3` (glob test `src/**/*.test.ts`), `4069649` (auto-deploy dinonaktifkan), `a7c94cb` (web preview menunjuk API preview), `09153dd` (pengerasan).

---

## 5. Unit Test

**Framework:** `node:test` + `node:assert/strict` + `tsx`. Bukan Jest/Vitest.

**Cara menjalankan** (Windows, dari root repo):

```
cd Project-FullAi/apps/api
npm.cmd test
```

`npm test` menjalankan `node --import tsx --test "src/**/*.test.ts"`. Di Linux/macOS, cukup `npm test`.

**Hasil lokal:** `tests 265`, `pass 265`, `fail 0`.

**Jumlah per file** (dihitung dengan `node --import tsx --test --test-reporter=tap <file>` pada setiap file; path relatif terhadap `Project-FullAi/apps/api/`):

| Kelompok | File | Jumlah test |
|---|---|---|
| Controller (Prisma di-mock) | `src/controllers/dashboard.controller.test.ts` | 7 |
| Controller | `src/controllers/healthScore.controller.test.ts` | 6 |
| Controller | `src/controllers/maintenance.controller.test.ts` | 18 |
| Controller | `src/controllers/mileage.controller.test.ts` | 12 |
| Controller | `src/controllers/motorcycle.controller.test.ts` | 22 |
| Controller | `src/controllers/recommendation.controller.test.ts` | 7 |
| Controller | `src/controllers/service.controller.test.ts` | 20 |
| Middleware | `src/middleware/errorHandler.test.ts` | 9 |
| Schema (Zod) | `src/schemas/maintenance.schema.test.ts` | 18 |
| Schema (Zod) | `src/schemas/mileage.schema.test.ts` | 18 |
| Schema (Zod) | `src/schemas/motorcycle.schema.test.ts` | 20 |
| Schema (Zod) | `src/schemas/recommendation.schema.test.ts` | 10 |
| Schema (Zod) | `src/schemas/service.schema.test.ts` | 18 |
| Service | `src/services/healthScore.service.test.ts` | 20 |
| Service | `src/services/maintenanceCalculation.service.test.ts` | 22 |
| Service | `src/services/recommendation.service.test.ts` | 22 |
| Regression | `src/tests/regression.test.ts` | 10 |
| Utils | `src/utils/response.test.ts` | 6 |
| **Total** | | **265** |

**Ringkasan per kelompok:**

| Kelompok | Jumlah |
|---|---|
| Schema | 84 |
| Service | 64 |
| Controller | 92 |
| Utils dan middleware | 15 |
| Regression | 10 |
| **Total** | **265** |

Jumlah awal sebelum P11 adalah 49 s.d. 51 test. Test yang ditambahkan memeriksa perilaku nyata (validasi input, status HTTP, aturan bisnis, dan urutan data), bukan test dummy.

---

## 6. Skenario Merah vs Hijau

| | Run #1 (merah, Wave 1) | Run #2 (merah, simulasi) | Run #3 (hijau) |
|---|---|---|---|
| Run ID | [46179711431](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/actions/runs/46179711431) | [46185099211](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/actions/runs/46185099211) | [46185183131](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/actions/runs/46185183131) |
| Commit | `4069649` | `a7c94cb` | `072c23e` |
| Hasil test | 52 test: 51 pass, 1 fail (test simulasi) | 266 test: 265 pass, 1 fail (test simulasi) | 265 test: 265 pass, 0 fail |
| Job `test` | Gagal | Gagal | Sukses |
| Job `build` | Skipped | Skipped | Sukses |
| Job `deploy-preview` | Skipped | Skipped | Sukses |
| Yang dibuktikan | Test gagal menghentikan pipeline sebelum build | Efek merah: test gagal, build dan deploy tidak jalan, Preview lama tetap aman | Jalur penuh berjalan sampai Vercel Preview |
| Run #4 (tip final) | [46189005764](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/actions/runs/46189005764) · commit `d532d94` | 265 test: 265 pass, 0 fail · `test` → `build` → `deploy-preview` sukses | API https://smart-motorcycle-jij56vmpc-san-19a3.vercel.app · Web https://smart-motorcycle-1qbku1p92-san-19a3.vercel.app · E2E 29/29 (`e2e-preview-run4.txt`) |

**Penjelasan skenario merah:** test simulasi sengaja gagal. Job `test` keluar dengan kode 1, sehingga `build` dan `deploy-preview` tidak dijalankan. Tidak ada deployment baru yang dibuat, dan Preview yang sudah berjalan tetap dipertahankan. Test simulasi dihapus pada `072c23e`.

**Penjelasan skenario hijau:** seluruh 265 test lulus, build API dan web sukses, lalu deploy API dan web ke Vercel Preview. URL preview tercatat di ringkasan job `deploy-preview`.

**Bukti visual:** lihat bagian 12 dan folder `Project-FullAi/docs/p11/evidence/`.

---

## 7. Deployment Preview

| Komponen | URL |
|---|---|
| API preview | https://smart-motorcycle-qabwq6ukp-san-19a3.vercel.app |
| Web preview | https://smart-motorcycle-l67lx6c2l-san-19a3.vercel.app |

- Web preview memanggil API preview, bukan API production (`VITE_API_URL` diisi saat build).
- Preview memakai **database terpisah** dari production. Data uji dari preview tidak masuk ke production.
- Mengapa production tidak tersentuh:
  - deploy tanpa `--prod`;
  - `deploy-preview` hanya berjalan untuk push ke `v1.0_dev`;
  - auto-deploy Git dinonaktifkan untuk `v1.0_dev`;
  - E2E hanya dijalankan terhadap API preview.
- Perbaikan BUG-001 (rotasi password database dan pembaruan `DATABASE_URL`) dilakukan pemilik proyek secara manual di Vercel. Pipeline tidak mengubah konfigurasi production.

Screenshot web preview (`03-web-preview-live.png`) menampilkan kondisi awal: belum ada motor terdaftar di database preview.

---

## 8. E2E

- Skrip: `Project-FullAi/docs/p11/evidence/e2e-preview.mjs`
- Output: `Project-FullAi/docs/p11/evidence/e2e-preview.txt`
- Hasil: **29 pass, 0 fail**. Dijalankan pada 2026-11-28 pukul 20:19 UTC terhadap API preview.
- Cakupan: CRUD motor; validasi km dan input kosong (BUG-019); status maintenance `OVERDUE`; skor kesehatan; sinkronisasi servis ke jadwal (BUG-018); 404 untuk motor yang tidak ada (BUG-017); rekomendasi dan batas karakter; dashboard; route tidak dikenal dijawab JSON 404 (BUG-012); cascade delete motor.

**Cara mereproduksi:**

```
node Project-FullAi/docs/p11/evidence/e2e-preview.mjs https://smart-motorcycle-qabwq6ukp-san-19a3.vercel.app
```

Skrip membuat dan menghapus data uji di database preview. **Jangan dijalankan ke URL production.**

---

## 9. Bug yang Diperbaiki

| ID | Judul | Severity | Commit |
|---|---|---|---|
| BUG-012 | Endpoint tidak dikenal mengembalikan HTML, bukan JSON | Medium | `f899727` |
| BUG-013 | Body JSON rusak atau terlalu besar dilaporkan sebagai HTTP 500 | Medium | `987dc1b` |
| BUG-014 | Pesan error internal bocor di respons production | High | `cef3635` |
| BUG-015 | Rekomendasi salah topik karena pencocokan keyword substring | Medium | `9e5b801` (api), `48a78d9` (web) |
| BUG-016 | Dashboard `totalServices` terpotong maksimal 5 | Low | `8b60284` |
| BUG-017 | `GET /motorcycles/:id/services` mengembalikan 200 untuk motor yang tidak ada | Low | `e3f4f63` |
| BUG-018 | Edit riwayat servis tidak menyinkronkan jadwal maintenance | Medium | `ba9a8d3` |
| BUG-019 | `z.coerce` mengubah input kosong, `null`, atau boolean menjadi 0 atau tanggal 1970 | Medium | `9e97f3a` |
| BUG-020 | Kartu overdue dashboard menampilkan "Terlewat X KM" padahal km masih tersisa | Medium | `62ba6c0` |
| BUG-021 | Tanggal form memakai tanggal UTC (default "kemarin", selisih km negatif) | Medium | `d0f5110` |
| BUG-022 | Respons error production membocorkan host dan username database saat inisialisasi Prisma gagal | High | `47c5c54` |
| BUG-023 | Test `updateService` (mileage) lulus walau handler error karena lookup jadwal tidak di-stub | Low | `c552e6f` |

BUG-001 (kredensial database production) berstatus **RESOLVED**. `GET /api/motorcycles` di production sekarang mengembalikan HTTP 200. Detail setiap bug ada di `issues.md` bagian 5.

---

## 10. Catatan Riwayat Commit

Beberapa pesan commit lama tidak sesuai dengan isi perubahannya. Riwayat ini **tidak ditulis ulang**. Ketidaksesuaian dicatat di sini.

| Commit | Pesan commit | Isi sebenarnya |
|---|---|---|
| `186e68e` | "fix: handle null pointer exception in user authentication flow" | Proyek tidak memiliki fitur autentikasi. Commit hanya mengubah 1 baris di `recommendation.schema.test.ts` dan 1 baris di `issues.md`. |
| `046a257` | "fix: initialize errorHandler message variable" | Membatalkan validasi di 9 file API, mengosongkan `issues.md` dan `recommendation.schema.test.ts`. Dipulihkan di `de6511b`. |
| `b070c1a` | "feat: add GitHub Actions CI workflow and failure simulation test" | Isinya workflow CI dan test. Seharusnya memakai prefix `ci:` dan `test:`. |

---

## 11. Known Issues

Temuan berikut sudah teridentifikasi tetapi belum diperbaiki. Daftar lengkap dan deskripsinya ada di [`issues.md` bagian 11](issues.md#11-known-issues--backlog).

- F-2: CORS mengizinkan origin mana pun dengan `credentials: true` (disengaja untuk reviewer; tidak ada autentikasi; severity Low).
- F-3: catatan kilometer dengan tanggal mundur dapat lebih tinggi daripada catatan yang lebih baru.
- F-4: mengedit servis yang menaikkan `currentMileage` tidak membuat catatan kilometer; penulisan multi-langkah belum transaksional.
- F-5: tidak ada batas atas untuk km dan interval (overflow INT di atas 2.147.483.647).
- F-6: endpoint rekomendasi memeriksa keberadaan motor sebelum memvalidasi body.
- F-7: UX input angka tidak bisa dikosongkan; textarea keluhan belum memiliki `maxLength=500`.
- L10: pergeseran tanggal untuk pengguna di zona waktu UTC negatif saat mengedit tanggal servis atau maintenance.

---

## 12. Evidence

Folder: `Project-FullAi/docs/p11/evidence/` (indeks lengkap di `README.md` dalam folder tersebut).

| File | Isi |
|---|---|
| `01-ci-red-test-failed-deploy-skipped.png` | Skenario merah (run #2): job `test` gagal, `build` dan `deploy-preview` skipped |
| `02-ci-green-265-pass-deploy-preview.png` | Skenario hijau (run #3): 265/265, build dan deploy-preview sukses, URL preview |
| `03-web-preview-live.png` | Web preview aktif |
| `e2e-preview.txt` | Output E2E 29/29 pass terhadap API preview |
| `e2e-preview.mjs` | Skrip E2E |

Log lengkap setiap run tersedia di GitHub Actions (tautan di bagian 6).

---

## 13. Checklist Definition of Done

- [x] `npm test` API hijau: 265/265 pass (lokal)
- [x] Unit test minimal 200 (target dosen): 265
- [x] CI run #3 hijau sampai `deploy-preview`
- [x] Build API dan web sukses (job `build` pada run #3)
- [x] Skenario merah dibuktikan (run #2)
- [x] Screenshot merah dan hijau tersedia
- [x] E2E terhadap API preview: 29/29
- [x] BUG-012 s.d. BUG-023 diperbaiki dan dicatat di `issues.md`
- [x] Tidak ada secret, host database, atau username di dokumen dan evidence
- [x] Run #4 pada tip final hijau (265/265, deploy Preview sukses, E2E 29/29)
- [ ] Push ke remote (menunggu konfirmasi pemilik)
- [ ] Branch `V1.1` dibuat dari tip `v1.0_dev` yang hijau

**Next:** setelah push final ke `v1.0_dev`, catat hasil run #4 di tabel bagian 6, lalu konfirmasi push ke remote sebelum membuat `V1.1`.
