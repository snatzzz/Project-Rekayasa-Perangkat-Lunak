# Laporan P12 — Arsitektur Folder Kode

## 1. Ringkasan

Tugas P12: memastikan arsitektur folder kode masuk akal dan mudah dipahami, serta dapat menjelaskan arsitektur
beserta alasan pemilihannya.

Hasil:
1. Dokumen **[ARCHITECTURE.md](ARCHITECTURE.md)** menjelaskan arsitektur sistem, struktur folder backend dan
   frontend, alur satu request, alasan setiap folder, alternatif yang dipertimbangkan, konvensi penamaan, dan
   urutan kerja saat menambah fitur.
2. Struktur folder dirapikan tanpa menghapus file dan tanpa mengubah perilaku aplikasi.
3. Seluruh 265 unit test tetap lulus, build API dan web sukses, dan aplikasi live di Preview dan production.

## 2. Alur Branch

```
V1.1 (rilis P11, 4f00d7e) ──► v1.1_dev (pekerjaan P12) ──► main + V1.2 (rilis P12, e991e21)
```

`V1.1` tidak diubah. `main` di-fast-forward ke tip `v1.1_dev` yang hijau, lalu `V1.2` dibuat dari commit yang sama.

## 3. Perubahan Struktur

| Commit | Perubahan | Alasan |
|---|---|---|
| `73b09fc` | Helper test (`testHelpers.ts`, `testEnv.ts`) dipindah dari `apps/api/src/controllers/` ke `apps/api/src/tests/helpers/` | Folder `controllers/` hanya berisi controller dan test-nya; alat bantu test punya tempat sendiri |
| `4fcb296` | Dokumen di root `Project-FullAi/` dikelompokkan: `docs/guides/` (HowToRun, TROUBLESHOOTING, SECURITY_REVIEW), `docs/tugas/` (TUGASP5, PENYEMPURNAAN_MVP, checklist_mvp), `docs/demo/` (video demo); semua tautan diperbarui | Folder aplikasi tidak lagi bercampur dengan laporan tugas dan video; dokumen dikelompokkan menurut fungsinya |
| `05fe8fb` | `ARCHITECTURE.md` ditambahkan; diagram struktur di `README.md` dan `HowToRun.md` diperbarui | Penjelasan arsitektur dan alasannya ada di satu dokumen yang dirujuk dari README |
| `e991e21` | Pipeline CI juga berjalan untuk `v1.1_dev`; deploy otomatis Vercel dimatikan untuk branch itu | Branch pengembangan P12 mendapat gating test → build → deploy Preview yang sama seperti P11 |

Ringkasan arsitektur (detail dan alasan lengkap di [ARCHITECTURE.md](ARCHITECTURE.md)):
- **Backend berlapis:** `routes/` → `controllers/` → `schemas/` (validasi Zod) dan `services/` (logika bisnis murni)
  → `utils/` (Prisma, format respons), dengan `middleware/` untuk error terpusat.
- **Frontend per halaman:** `pages/` mengikuti 6 menu fitur, `components/` untuk UI yang dipakai ulang,
  `services/api.ts` sebagai satu-satunya pintu ke backend, `context/` hanya untuk motor aktif.

## 4. Verifikasi

| Pemeriksaan | Hasil |
|---|---|
| Unit test API (`npm test`) | 265/265 lulus |
| Build API (`npm run build`) | Sukses, 0 error TypeScript |
| Build web (`npm run build`) | Sukses |
| CI run #6 pada `e991e21` | [46369672896](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak/actions/runs/46369672896): `test` 265/265 → `build` → `deploy-preview`, semua sukses |
| Preview | Web https://smart-motorcycle-aar4hehhm-san-19a3.vercel.app · API https://smart-motorcycle-bajx2i3dv-san-19a3.vercel.app |
| E2E terhadap API Preview | 29/29 lulus (`node Project-FullAi/docs/p11/evidence/e2e-preview.mjs <api-preview-url>`) |
| Production setelah `main` diperbarui | Status Vercel `success` untuk api dan web. Smoke test read-only: `GET /api/motorcycles` 200, id 0 → 400, id tak dikenal → 404, route tak dikenal → 404, body tidak valid → 400, web 200 |

## 5. Evidence

Folder: [`Project-FullAi/docs/p12/evidence/`](Project-FullAi/docs/p12/evidence/)

| File | Membuktikan |
|---|---|
| [`p12-branch-V1.2-e991e21.png`](Project-FullAi/docs/p12/evidence/p12-branch-V1.2-e991e21.png) | Branch `V1.2` di GitHub pada commit `e991e21`, "up to date with main", dengan `ARCHITECTURE.md` di root |
| [`p12-commit-e991e21-main.png`](Project-FullAi/docs/p12/evidence/p12-commit-e991e21-main.png) | Commit `e991e21` berada di `main` dengan 5/5 check lulus |
| [`p12-compare-main-V1.2.png`](Project-FullAi/docs/p12/evidence/p12-compare-main-V1.2.png) | Perbandingan `main...V1.2`: kedua branch identik |

## 6. Catatan

- Tidak ada file yang dihapus. File yang tidak lagi dirujuk kode dicatat di bagian Catatan pada `ARCHITECTURE.md`.
- `Project-FullAi/README.md`, `docs/guides/HowToRun.md`, dan `docs/tugas/checklist_mvp.md` masih menautkan
  `DEMO_SCRIPT.md`, yang sudah dihapus sejak commit `75fc15f`.
