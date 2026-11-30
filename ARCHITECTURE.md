# Arsitektur Kode — Smart Motorcycle Health & Maintenance System

Dokumen ini menjelaskan susunan folder proyek dan **alasan** di balik setiap pilihan.
Prinsipnya sama dengan prinsip proyek sejak awal: sederhana, mudah dijelaskan, dan sesuai lingkup MVP.

---

## 1. Gambaran Besar

```
Browser ──► Web (React + Vite) ──HTTP/JSON──► API (Express + Prisma) ──► MySQL / TiDB Cloud
            apps/web                          apps/api
```

| Bagian | Teknologi | Deploy |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind | Vercel project `smart-motorcycle-web` |
| Backend | Express 5, TypeScript, Prisma 5, Zod | Vercel project `smart-motorcycle-api` (serverless) |
| Database | MySQL (Docker, lokal) / TiDB Cloud (online) | Production dan Preview memakai database terpisah |
| CI/CD | GitHub Actions `.github/workflows/p11.yml` | test → build → deploy Preview |

**Kenapa frontend dan backend dipisah?** Keduanya punya siklus build, dependensi, dan target deploy yang berbeda.
Dengan dipisah, API bisa diuji tanpa browser (unit test), web bisa di-build tanpa database, dan masing-masing
di-deploy sebagai project Vercel sendiri. Kontrak di antara keduanya hanya satu: REST API berformat JSON.

---

## 2. Struktur Repository

```
Project-Rekayasa-Perangkat-Lunak/
├── .github/workflows/p11.yml   # Pipeline CI/CD (harus di root agar dibaca GitHub)
├── ARCHITECTURE.md             # Dokumen ini
├── README.md                   # Ringkasan proyek
├── SPESIFIKASI.md              # Rancangan awal (arsitektur, schema DB, endpoint)
├── P11_REPORT.md               # Laporan tugas P11
├── P12_REPORT.md               # Laporan tugas P12 (arsitektur folder)
├── issues.md                   # Daftar bug, root cause, dan perbaikan
├── docs/P11_TEST_PLAN.md       # Rencana unit test P11
└── Project-FullAi/             # Semua kode aplikasi
    ├── README.md               # Panduan instalasi & menjalankan aplikasi
    ├── docker-compose.yml      # MySQL lokal untuk development
    ├── apps/
    │   ├── api/                # Backend
    │   └── web/                # Frontend
    └── docs/
        ├── guides/             # Panduan operasional: HowToRun, TROUBLESHOOTING, SECURITY_REVIEW
        ├── tugas/              # Artefak tugas dosen: TUGASP5, PENYEMPURNAAN_MVP, checklist_mvp
        ├── demo/               # Rekaman demo (DEMO.mp4, DEMO_tmp.mp4)
        ├── p11/evidence/       # Bukti P11: screenshot CI, hasil E2E
        └── p12/evidence/       # Bukti P12: screenshot branch V1.2 & main
```

**Alasan:**
1. **Kode di satu folder (`Project-FullAi/apps/`)** — siapa pun yang membuka repo langsung tahu di mana aplikasinya.
   Pola `apps/<nama>` adalah konvensi monorepo yang umum, tanpa perlu tool monorepo (Nx/Turborepo) yang berlebihan
   untuk 2 aplikasi.
2. **Dokumen dikelompokkan menurut fungsinya** (`guides/`, `tugas/`, `demo/`, `p11/`) — sebelumnya semua file `.md`
   dan video tercampur di root `Project-FullAi/` bersama kode. Sekarang folder aplikasi bersih, dan pembaca tahu
   dokumen mana yang untuk *menjalankan* aplikasi dan mana yang *laporan tugas*.
3. **Dokumen tingkat repo tetap di root** (`README`, `SPESIFIKASI`, `issues`, `P11_REPORT`) — dokumen ini sudah
   dirujuk oleh penilaian tugas sebelumnya, jadi lokasinya dipertahankan agar tautan lama tidak putus.
4. **Workflow CI di `.github/` root** — GitHub Actions hanya membaca folder ini (lihat `issues.md`).

---

## 3. Backend — `Project-FullAi/apps/api`

### 3.1 Struktur

```
apps/api/
├── api/index.ts            # Entry point Vercel serverless (hanya me-re-export app Express)
├── prisma/
│   ├── schema.prisma       # 4 model: Motorcycle, MileageRecord, ServiceHistory, MaintenanceSchedule
│   ├── migrations/         # Riwayat migrasi database
│   └── seed.ts             # Data contoh untuk demo
├── src/
│   ├── server.ts           # Membuat app Express: CORS, JSON parser, router, 404, error handler
│   ├── routes/             # URL → controller (tanpa logika)
│   ├── controllers/        # Alur request: validasi → query database → panggil service → kirim respons
│   ├── schemas/            # Validasi input dengan Zod
│   ├── services/           # Logika bisnis murni (tanpa Express, tanpa database)
│   ├── middleware/         # Error handler terpusat + handler 404
│   ├── utils/              # prisma.ts (koneksi DB tunggal), response.ts (format JSON seragam)
│   └── tests/
│       ├── helpers/        # Alat bantu test: stub Prisma, req/res palsu, fixture
│       └── regression.test.ts
├── vercel.json
└── package.json
```

### 3.2 Alur satu request

Contoh `POST /api/motorcycles/:id/services`:

```
routes/motorcycle.routes.ts      router.post('/:id/services', createService)
        │
controllers/service.controller.ts
        ├─► schemas/service.schema.ts            validasi body (Zod) → 400 bila salah
        ├─► utils/prisma.ts                      cek motor, simpan servis, update km
        ├─► (sinkron jadwal maintenance terkait)
        └─► utils/response.ts                    sendSuccess(res, ..., 201)
        │
        └─ error apa pun → next(err) → middleware/errorHandler.ts → 400/404/500 berformat sama
```

### 3.3 Kenapa *layered* (routes → controllers → schemas/services → utils)?

| Folder | Tanggung jawab tunggal | Alasan dipisah |
|---|---|---|
| `routes/` | Memetakan URL & method ke fungsi | Daftar endpoint bisa dibaca dalam satu layar, cocok dengan tabel endpoint di `SPESIFIKASI.md` |
| `controllers/` | Mengatur alur satu request | Satu tempat untuk melihat "apa yang terjadi saat endpoint X dipanggil" |
| `schemas/` | Aturan input yang valid | Aturan validasi (km tidak negatif, keluhan 3–500 karakter) ada di satu tempat, bisa dites tanpa server |
| `services/` | Logika bisnis: status maintenance, Health Score, rekomendasi | **Fungsi murni** — input → output, tanpa database. Inilah inti "explainable rule-based" proyek, dan paling mudah diuji (64 test) |
| `middleware/` | Penanganan error terpusat | Semua error menghasilkan format JSON yang sama, dan detail internal tidak bocor di production |
| `utils/` | Koneksi DB tunggal & format respons | Dipakai ulang semua controller; satu PrismaClient mencegah koneksi berlebih di serverless |

**Alternatif yang dipertimbangkan:**
- *Struktur per fitur* (`modules/motorcycle/{route,controller,schema}.ts`) — bagus untuk aplikasi besar,
  tetapi 6 fitur proyek ini saling terkait (servis ↔ maintenance ↔ km ↔ health score) sehingga batas fiturnya
  tidak tegas. Struktur per lapisan lebih mudah dijelaskan dan sudah dipakai sejak `SPESIFIKASI.md`.
- *Clean Architecture / repository pattern* — menambah lapisan abstraksi di atas Prisma tanpa manfaat nyata
  untuk 4 tabel. Untuk testing, Prisma cukup di-stub langsung (`tests/helpers/testHelpers.ts`).

### 3.4 Test diletakkan di samping kode

`service.controller.ts` ↔ `service.controller.test.ts`. Alasannya: saat membuka sebuah file, test-nya langsung
terlihat, dan `npm test` menemukan semuanya dengan satu pola `src/**/*.test.ts`.
Yang **bukan** test unit (helper, test regresi lintas modul) ada di `src/tests/` supaya folder kode produksi
seperti `controllers/` hanya berisi controller dan test-nya.

---

## 4. Frontend — `Project-FullAi/apps/web`

### 4.1 Struktur

```
apps/web/
├── index.html
├── public/                 # File statis yang disajikan apa adanya (favicon, halaman verifikasi teknis)
├── src/
│   ├── main.tsx            # Mount React
│   ├── App.tsx             # Layout utama + perpindahan halaman
│   ├── pages/              # 1 file = 1 menu: Dashboard, Motor, Kilometer, Servis, Maintenance, Rekomendasi
│   ├── components/         # UI yang dipakai ulang: Navbar, Sidebar, Modal, Badge, Toast, Skeleton, EmptyState
│   ├── context/            # MotorcycleContext: motor aktif yang dipakai semua halaman
│   ├── services/api.ts     # Satu-satunya tempat yang memanggil backend (fetch)
│   ├── types/index.ts      # Tipe data yang sama dengan respons API
│   ├── utils/date.ts       # Helper tanggal lokal (WIB)
│   └── assets/             # Gambar yang di-import kode
└── vite.config.ts
```

### 4.2 Alasan

1. **`pages/` mengikuti menu sidebar** — 6 halaman = 6 fitur MVP. Untuk mencari kode fitur "Riwayat Servis",
   cukup buka `ServicesPage.tsx`.
2. **`components/` hanya berisi UI generik** — komponen yang dipakai lebih dari satu halaman. Komponen yang hanya
   dipakai satu halaman tetap di file halamannya (YAGNI).
3. **`services/api.ts` sebagai satu pintu ke backend** — base URL (`VITE_API_URL`), penanganan error, dan format
   respons diurus di satu file. Halaman tidak pernah memanggil `fetch` langsung, sehingga mengganti URL API
   (misalnya ke Preview) tidak menyentuh halaman.
4. **`context/` untuk state global yang benar-benar global** — hanya "motor aktif". Tidak memakai Redux/Zustand
   karena state bersama aplikasi ini cuma satu.
5. **Routing tanpa library** — `App.tsx` berpindah halaman dengan state `PageId`. Aplikasi satu pengguna dengan
   6 menu tidak membutuhkan React Router.

---

## 5. Konvensi Penamaan

| Jenis | Pola | Contoh |
|---|---|---|
| Controller API | `<fitur>.controller.ts` | `mileage.controller.ts` |
| Schema Zod | `<fitur>.schema.ts` | `service.schema.ts` |
| Service bisnis | `<logika>.service.ts` | `healthScore.service.ts` |
| Router | `<resource>.routes.ts` | `motorcycle.routes.ts` |
| Unit test | `<file>.test.ts` di samping file | `response.test.ts` |
| Halaman web | `<Nama>Page.tsx` | `DashboardPage.tsx` |
| Komponen web | `PascalCase.tsx` | `EmptyState.tsx` |

Akhiran `.controller`, `.schema`, `.service` membuat peran file terbaca dari namanya saja, bahkan di hasil pencarian.

---

## 6. Menambah Fitur Baru (urutan kerja)

1. `prisma/schema.prisma` + migrasi, bila butuh tabel/kolom baru.
2. `src/schemas/<fitur>.schema.ts` — aturan input, beserta test-nya.
3. `src/services/<logika>.service.ts` — bila ada aturan bisnis, sebagai fungsi murni, beserta test-nya.
4. `src/controllers/<fitur>.controller.ts` — alur request, beserta test dengan Prisma di-stub.
5. Daftarkan di `src/routes/`.
6. Web: tambahkan fungsi di `services/api.ts`, tipe di `types/index.ts`, lalu halaman di `pages/`.

---

## 7. Catatan

- File yang tidak lagi dirujuk kode (`src/assets/react.svg`, `vite.svg`, `hero.png`, `public/icons.svg`,
  `docs/demo/DEMO_tmp.mp4`) sengaja **tidak dihapus**; keputusan penghapusan diserahkan ke pemilik repo.
- `apps/web/README.md` masih berisi template bawaan Vite; panduan yang berlaku ada di `Project-FullAi/README.md`.
- `Project-FullAi/README.md`, `docs/guides/HowToRun.md`, dan `docs/tugas/checklist_mvp.md` menautkan `DEMO_SCRIPT.md`, yang sudah
  dihapus dari repo pada commit `75fc15f`.
