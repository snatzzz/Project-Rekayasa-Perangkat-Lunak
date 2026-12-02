# POST-DEPLOYMENT BUG AUDIT & ISSUE RESOLUTION

## 1. Informasi Proyek
- **Nama Aplikasi**: Smart Motorcycle Health & Maintenance System
- **Repository**: [https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak.git](https://github.com/snatzzz/Project-Rekayasa-Perangkat-Lunak.git)
- **Production Frontend URL**: [https://smart-motorcycle-web.vercel.app/](https://smart-motorcycle-web.vercel.app/)
- **Production Backend URL**: [https://smart-motorcycle-api.vercel.app/](https://smart-motorcycle-api.vercel.app/)
- **Technology Stack**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Node.js (Express 5), Prisma ORM 5, TiDB Cloud Serverless (MySQL-compatible)
- **Tanggal Audit**: 17 November 2026
- **Branch Audit**: `fix/post-deployment-bug-audit`
- **Commit Target**: `e46245e`

---

## 2. Tujuan Audit
Audit ini bertujuan untuk mengidentifikasi seluruh masalah dan bug setelah aplikasi di-deploy ke lingkungan produksi (Vercel & TiDB Cloud). Setiap temuan diinvestigasi penyebab dasarnya (*root cause*), diperbaiki secara menyeluruh pada source code, diuji dengan *regression test*, serta didokumentasikan secara transparan untuk memenuhi standar pengujian akademik mata kuliah Rekayasa Perangkat Lunak.

---

## 3. Metodologi Pengujian
1. **Production Endpoint Testing**: Pengujian langsung terhadap endpoint produksi Vercel (`GET /api/motorcycles`, `GET /`) menggunakan utilitas HTTP/cURL.
2. **API Logic & Boundary Testing**: Pengujian input negatif, nilai batas (boundary), relasi data, dan konsistensi antar-tabel database.
3. **Automated Unit Testing**: Eksekusi 51 unit test backend menggunakan native test runner Node.js (`node --import tsx --test`).
4. **Build Verification**: Pengujian kompilasi TypeScript dan bundler frontend (`npm run build` pada `apps/api` dan `apps/web`).
5. **Database Referential Integrity Audit**: Pemeriksaan cascading delete, foreign key, serta sinkronisasi antar-tabel saat operasi CRUD.

---

## 4. Ringkasan Temuan Bug

| Bug ID | Judul | Kategori | Severity | GitHub Issue Ref | Status |
|---|---|---|---|---|---|
| **BUG-001** | Kegagalan Autentikasi Kredensial TiDB Cloud Serverless di Environment Vercel | Database / Deployment | Critical | Issue #1 | RESOLVED (rotasi password + update `DATABASE_URL`; production `GET /api/motorcycles` HTTP 200) |
| **BUG-002** | Odometer Bertentangan: Service Mileage Lebih Rendah dari Current Mileage Diterima | Business Logic / API | High | Issue #2 | RESOLVED |
| **BUG-003** | Inkonsistensi Odometer: Update Service Mileage Tidak Menyinkronkan Current Mileage Motor | Business Logic | Medium | Issue #3 | RESOLVED |
| **BUG-004** | Validasi Odometer Terbalik: Jadwal Servis Terakhir Melebihi Kilometer Motor Saat Ini | Validation / API | High | Issue #4 | RESOLVED |
| **BUG-005** | Inkonsistensi Riwayat Odometer: Update Profil Motor Tidak Mencatat MileageRecord | Data Consistency | Medium | Issue #5 | RESOLVED |
| **BUG-006** | Penurunan Odometer Diam-Diam Melalui Update Profil Motor | Business Logic / Security | High | Issue #6 | RESOLVED |
| **BUG-007** | Ketidakstabilan Urutan Data Riwayat Odometer dan Servis Pada Timestamp Identik | Database Query / UI | Low | Issue #7 | RESOLVED |
| **BUG-008** | Pencatatan Tanggal Servis dan Odometer di Masa Depan Tanpa Validasi Batas Waktu | Validation | Medium | Issue #8 | RESOLVED |
| **BUG-009** | Validasi Input Keluhan Rekomendasi Terlalu Longgar (DDoS / Memory Risk) | Validation / Reliability | Medium | Issue #9 | RESOLVED |
| **BUG-010** | Unhandled Negative/Zero Parameter ID Mengakibatkan Query Database Tidak Valid | API / Reliability | Medium | Issue #10 | RESOLVED |
| **BUG-011** | Potensi Yatim Record Relasi (Orphan Records) Saat Penghapusan Motor | Database Integrity | High | Issue #11 | RESOLVED |
| **BUG-012** | Endpoint Tidak Dikenal Mengembalikan Halaman HTML, Bukan JSON | API / Contract | Medium | Wave 2 QA | RESOLVED |
| **BUG-013** | Body JSON Rusak / Terlalu Besar Dilaporkan Sebagai HTTP 500 | API / Error Handling | Medium | Wave 2 QA | RESOLVED |
| **BUG-014** | Pesan Error Internal Bocor di Respons Production | Security / Error Handling | High | Wave 2 QA | RESOLVED |
| **BUG-015** | Rekomendasi Salah Topik Karena Pencocokan Keyword Substring | Business Logic | Medium | Wave 2 QA | RESOLVED |
| **BUG-016** | Dashboard `totalServices` Terpotong Maksimal 5 | API / Data | Low | Wave 2 QA | RESOLVED |
| **BUG-017** | `GET /motorcycles/:id/services` Mengembalikan 200 untuk Motor yang Tidak Ada | API / Contract | Low | Wave 2 QA | RESOLVED |
| **BUG-018** | Edit Riwayat Servis Tidak Menyinkronkan Jadwal Maintenance Terkait | Data Consistency | Medium | Wave 2 QA | RESOLVED |
| **BUG-019** | `z.coerce` Mengubah Input Kosong/`null`/Boolean Menjadi 0 atau Tanggal 1970 | Validation | Medium | Wave 2 QA | RESOLVED |
| **BUG-020** | Kartu Overdue Dashboard Menampilkan "Terlewat X KM" Padahal Masih Tersisa | UI / Display | Medium | Wave 2 QA | RESOLVED |
| **BUG-021** | Tanggal Form Memakai Tanggal UTC: Default "Kemarin" dan Riwayat Kilometer "+-500 KM" | UI / Date Handling | Medium | Wave 2 QA | RESOLVED |
| **BUG-022** | Respons Error Production Membocorkan Host dan Username Database pada Error Inisialisasi Prisma | Security / Error Handling | High | - | RESOLVED |
| **BUG-023** | Test `updateService` (Mileage) Lulus Walau Handler Error karena Lookup Jadwal Tidak Di-stub | Test Quality | Low | - | RESOLVED |

---

## 5. Detail Setiap Bug

> **Catatan riwayat (BUG-001 s.d. BUG-011)**: Perbaikan BUG-001 s.d. BUG-011 yang tercatat di commit `e46245e` sempat dibatalkan oleh commit `046a257` ("fix: initialize errorHandler message variable"), yang ternyata juga menghapus validasi di 9 file API dan mengosongkan `issues.md` serta `recommendation.schema.test.ts`. Perbaikan tersebut dipulihkan di commit `de6511b` (diambil dari `186e68e`, dengan inisialisasi `errorHandler` yang benar tetap dipertahankan). Pesan commit `046a257` dan `186e68e` tidak sesuai isi perubahannya; riwayat lama tidak ditulis ulang, dan ketidaksesuaiannya didokumentasikan di `P11_REPORT.md`.

### BUG-001 — Kegagalan Autentikasi Kredensial TiDB Cloud Serverless di Environment Vercel
- **GitHub Issue**: Issue #1
- **Category**: Database / Deployment
- **Severity**: Critical
- **Environment**: Production
- **Status**: RESOLVED (kredensial database dirotasi oleh pemilik proyek dan `DATABASE_URL` di Vercel diperbarui; `GET /api/motorcycles` di production kini mengembalikan HTTP 200)

**Deskripsi Masalah**:
Saat endpoint `https://smart-motorcycle-api.vercel.app/api/motorcycles` diakses secara publik, backend mengembalikan status HTTP 500 dengan pesan error:
```json
{
  "success": false,
  "message": "Gagal inisialisasi koneksi database: NO_CODE",
  "error": ["Authentication failed against database server at `<TIDB_HOST>`, the provided database credentials for `<DB_USER>` are not valid."]
}
```

**Langkah Reproduksi**:
1. Jalankan `curl -s https://smart-motorcycle-api.vercel.app/api/motorcycles`.
2. Periksa respons JSON yang dikembalikan.

**Expected Result**:
Backend berhasil terhubung ke TiDB Cloud Serverless dan mengembalikan daftar array motor dengan HTTP 200.

**Actual Result**:
Prisma Client gagal melakukan handshake autentikasi (Authentication failed).

**Root Cause**:
Environment variable `DATABASE_URL` yang terkonfigurasi pada Vercel Project Settings menggunakan password/kredensial yang tidak valid atau telah di-reset pada TiDB Cloud console.

**Solusi yang Diterapkan**:
Kredensial database tidak boleh disimpan di source code. Pengguna perlu memperbarui variabel `DATABASE_URL` di Vercel Project Settings dengan format resmi TiDB Cloud Serverless:
`mysql://[USERNAME]:[PASSWORD]@[HOST]:4000/smart_motorcycle?sslaccept=strict`

**File yang Diubah**:
`Project-FullAi/apps/api/src/utils/prisma.ts` (penyempurnaan penanganan TLS).

**Testing dan Bukti Verifikasi**:
Respons cURL pada deployment produksi mencatat kegagalan handshake autentikasi.

---

### BUG-002 — Odometer Bertentangan: Service Mileage Lebih Rendah dari Current Mileage Diterima
- **GitHub Issue**: Issue #2
- **Category**: Business Logic / API
- **Severity**: High
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**:
Pada endpoint `POST /api/motorcycles/:id/services`, sistem sebelumnya mengizinkan pencatatan servis dengan kilometer lebih kecil daripada kilometer motor saat ini.

**Langkah Reproduksi**:
1. Motor memiliki odometer saat ini 18.500 KM.
2. Kirim request `POST /api/motorcycles/:id/services` dengan body `{ "mileage": 10000, ... }`.
3. Servis tersimpan tanpa penolakan logika.

**Expected Result**:
API menolak request dengan HTTP 400 dan pesan bahwa kilometer servis tidak boleh lebih rendah dari odometer saat ini.

**Actual Result**:
Servis tersimpan, merusak konsistensi logika pemeliharaan.

**Root Cause**:
Tidak adanya pengecekan kondisi `if (validated.mileage < motorcycle.currentMileage)` di `createService` controller.

**Solusi yang Diterapkan**:
Menambahkan validasi di `service.controller.ts` sebelum pembuatan record servis:
```typescript
if (validated.mileage < motorcycle.currentMileage) {
  sendError(res, `Kilometer servis (${validated.mileage.toLocaleString()} KM) tidak boleh lebih rendah dari kilometer saat ini`, null, 400)
  return
}
```

**File yang Diubah**:
`Project-FullAi/apps/api/src/controllers/service.controller.ts`

**Commit Hash**: `e46245e`

---

### BUG-003 — Inkonsistensi Odometer: Update Service Mileage Tidak Menyinkronkan Current Mileage Motor
- **GitHub Issue**: Issue #3
- **Category**: Business Logic
- **Severity**: Medium
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**:
Pada endpoint `PUT /api/services/:id`, pengguna dapat memperbarui kilometer servis ke nilai yang lebih tinggi, tetapi `currentMileage` pada profil motor tidak ikut terbarui.

**Root Cause**:
Fungsi `updateService` hanya memperbarui tabel `service_histories` tanpa menyinkronkan tabel `motorcycles`.

**Solusi yang Diterapkan**:
Menambahkan pengecekan di `updateService` untuk mengupdate `motorcycle.currentMileage` jika kilometer servis yang baru melebihi odometer motor saat ini.

**File yang Diubah**:
`Project-FullAi/apps/api/src/controllers/service.controller.ts`

**Commit Hash**: `e46245e`

---

### BUG-004 — Validasi Odometer Terbalik: Jadwal Servis Terakhir Melebihi Kilometer Motor Saat Ini
- **GitHub Issue**: Issue #4
- **Category**: Validation / API
- **Severity**: High
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**:
Pengguna dapat menginput jadwal maintenance baru (`POST /api/motorcycles/:id/maintenance`) dengan nilai `lastServiceMileage` yang lebih tinggi dari `currentMileage` motor. Hal ini mengakibatkan kalkulasi sisa kilometer menjadi tidak logis.

**Solusi yang Diterapkan**:
Menambahkan validasi:
```typescript
if (validated.lastServiceMileage > motorcycle.currentMileage) {
  sendError(res, `Kilometer servis terakhir tidak boleh melebihi kilometer motor saat ini`, null, 400)
  return
}
```
Aturan serupa juga diterapkan pada endpoint `PUT /api/maintenance/:id`.

**File yang Diubah**:
`Project-FullAi/apps/api/src/controllers/maintenance.controller.ts`

**Commit Hash**: `e46245e`

---

### BUG-005 — Inkonsistensi Riwayat Odometer: Update Profil Motor Tidak Mencatat MileageRecord
- **GitHub Issue**: Issue #5
- **Category**: Data Consistency
- **Severity**: Medium
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**:
Saat pengguna mengedit profil motor (`PUT /api/motorcycles/:id`) dan memperbarui nilai `currentMileage`, perubahan tersebut tidak dimasukkan ke dalam riwayat tabel `mileage_records`.

**Solusi yang Diterapkan**:
Menambahkan pembuatan record baru di tabel `mileageRecord` setiap kali `currentMileage` berhasil diperbarui via profil motor.

**File yang Diubah**:
`Project-FullAi/apps/api/src/controllers/motorcycle.controller.ts`

**Commit Hash**: `e46245e`

---

### BUG-006 — Penurunan Odometer Diam-Diam Melalui Update Profil Motor
- **GitHub Issue**: Issue #6
- **Category**: Business Logic / Security
- **Severity**: High
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**:
Endpoint `PUT /api/motorcycles/:id` mengizinkan pengurangan odometer secara bebas (misal dari 20.000 KM menjadi 5.000 KM), melanggar aturan integritas sistem pemantauan kendaraan.

**Solusi yang Diterapkan**:
Menambahkan validasi penolakan jika nilai baru `currentMileage` lebih rendah dari `existing.currentMileage`.

**File yang Diubah**:
`Project-FullAi/apps/api/src/controllers/motorcycle.controller.ts`

**Commit Hash**: `e46245e`

---

### BUG-007 — Ketidakstabilan Urutan Data Riwayat Odometer dan Servis Pada Timestamp Identik
- **GitHub Issue**: Issue #7
- **Category**: Database Query / UI
- **Severity**: Low
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**:
Query riwayat kilometer dan servis hanya menggunakan klausa `orderBy: { recordedAt: 'desc' }`. Jika dua record dibuat pada detik yang sama, urutan penampilan pada UI dapat melompat/tidak deterministik.

**Solusi yang Diterapkan**:
Menambahkan sekunder sort key: `orderBy: [{ recordedAt: 'desc' }, { id: 'desc' }]` di seluruh controller terkait (`mileage`, `service`, `dashboard`, `motorcycle`).

**File yang Diubah**:
- `Project-FullAi/apps/api/src/controllers/mileage.controller.ts`
- `Project-FullAi/apps/api/src/controllers/service.controller.ts`
- `Project-FullAi/apps/api/src/controllers/dashboard.controller.ts`
- `Project-FullAi/apps/api/src/controllers/motorcycle.controller.ts`

**Commit Hash**: `e46245e`

---

### BUG-008 — Pencatatan Tanggal Servis dan Odometer di Masa Depan Tanpa Validasi Batas Waktu
- **GitHub Issue**: Issue #8
- **Category**: Validation
- **Severity**: Medium
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**:
Pengguna dapat memasukkan tanggal servis atau tanggal kilometer di masa depan (misal tahun 2030), yang merusak kalkulasi hari tersisa (`remainingDays`).

**Solusi yang Diterapkan**:
Memvalidasi tanggal input tidak boleh melebihi waktu sekarang (`Date.now() + 60000`).

**File yang Diubah**:
- `Project-FullAi/apps/api/src/controllers/mileage.controller.ts`
- `Project-FullAi/apps/api/src/controllers/service.controller.ts`
- `Project-FullAi/apps/api/src/controllers/maintenance.controller.ts`

**Commit Hash**: `e46245e`

---

### BUG-009 — Validasi Input Keluhan Rekomendasi Terlalu Longgar (DDoS / Memory Risk)
- **GitHub Issue**: Issue #9
- **Category**: Validation / Reliability
- **Severity**: Medium
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**:
Schema rekomendasi tidak membatasi panjang teks keluhan, sehingga payload teks raksasa (ribuan karakter) dapat dikirimkan ke server dan membebani parser regex.

**Solusi yang Diterapkan**:
Menambahkan batasan maksimal 500 karakter pada `recommendationSchema` dan pengecekan defensif di controller:
```typescript
z.string().trim().min(3).max(500)
```

**File yang Diubah**:
- `Project-FullAi/apps/api/src/schemas/recommendation.schema.ts`
- `Project-FullAi/apps/api/src/controllers/recommendation.controller.ts`
- `Project-FullAi/apps/api/src/schemas/recommendation.schema.test.ts` (Unit test ditambahkan)

**Commit Hash**: `e46245e`

---

### BUG-010 — Unhandled Negative/Zero Parameter ID Mengakibatkan Query Database Tidak Valid
- **GitHub Issue**: Issue #10
- **Category**: API / Reliability
- **Severity**: Medium
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**:
Parameter ID seperti `/api/motorcycles/-5` atau `/api/motorcycles/0` lolos dari validasi `isNaN(id)` dan diteruskan ke Prisma Client, menyebabkan query tidak efisien dan potensi unhandled exception.

**Solusi yang Diterapkan**:
Memperbarui seluruh pengecekan ID di semua controller menjadi:
```typescript
if (isNaN(id) || id <= 0) {
  sendError(res, 'ID tidak valid', null, 400)
  return
}
```

**File yang Diubah**:
- `Project-FullAi/apps/api/src/controllers/motorcycle.controller.ts`
- `Project-FullAi/apps/api/src/controllers/mileage.controller.ts`
- `Project-FullAi/apps/api/src/controllers/service.controller.ts`
- `Project-FullAi/apps/api/src/controllers/maintenance.controller.ts`
- `Project-FullAi/apps/api/src/controllers/dashboard.controller.ts`
- `Project-FullAi/apps/api/src/controllers/healthScore.controller.ts`
- `Project-FullAi/apps/api/src/controllers/recommendation.controller.ts`

**Commit Hash**: `e46245e`

---

### BUG-011 — Potensi Yatim Record Relasi (Orphan Records) Saat Penghapusan Motor
- **GitHub Issue**: Issue #11
- **Category**: Database Integrity
- **Severity**: High
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**:
Pada beberapa lingkungan database managed seperti TiDB Cloud Serverless, foreign key cascade delete terkadang tidak dieksekusi secara otomatis jika foreign key constraints dinonaktifkan di tingkat sesi serverless.

**Solusi yang Diterapkan**:
Menjalankan transaksi atomik eksplisit (`prisma.$transaction`) di `deleteMotorcycle` yang secara berurutan menghapus data anak terlebih dahulu (`mileageRecords`, `serviceHistories`, `maintenanceSchedules`) sebelum menghapus record motor utama.

**File yang Diubah**:
`Project-FullAi/apps/api/src/controllers/motorcycle.controller.ts`

**Commit Hash**: `e46245e`

---

> **Wave 2 QA (P11, branch `v1.0_dev`)** — BUG-012 s.d. BUG-021 ditemukan lewat audit kontrak web↔api, smoke test API tanpa database (`DATABASE_URL` dummy `127.0.0.1:1`), dan unit test controller/schema dengan Prisma di-mock. Tidak ada database nyata yang disentuh. Regression test API ada di `Project-FullAi/apps/api/src/tests/regression.test.ts` serta test `todo` yang kini aktif di `src/**/*.test.ts`.

### BUG-012 — Endpoint Tidak Dikenal Mengembalikan Halaman HTML, Bukan JSON
- **GitHub Issue**: - (Wave 2 QA)
- **Category**: API / Contract
- **Severity**: Medium
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**:
Seluruh endpoint memakai format `{ success, message, data|error }`, tetapi route yang tidak terdaftar dijawab oleh handler bawaan Express berupa halaman HTML. Frontend (`request()` di `services/api.ts`) selalu memanggil `res.json()`, sehingga pengguna melihat pesan `Unexpected token '<' ... is not valid JSON`.

**Langkah Reproduksi**:
1. Jalankan API (`npx tsx src/server.ts`).
2. `curl -i http://localhost:3000/api/tidak-ada`.

**Expected Result**: HTTP 404 dengan `Content-Type: application/json` dan body `{"success":false,"message":"Endpoint tidak ditemukan","error":null}`.

**Actual Result**: HTTP 404 `text/html` berisi `<!DOCTYPE html> ... Cannot GET /api/tidak-ada`.

**Root Cause**: Tidak ada middleware 404 sebelum `errorHandler` di `server.ts`.

**Solusi yang Diterapkan**: Menambah `notFoundHandler` (memakai `sendError`) di `middleware/errorHandler.ts` dan memasangnya setelah `app.use('/api', apiRouter)`.

**File yang Diubah**:
- `Project-FullAi/apps/api/src/middleware/errorHandler.ts`
- `Project-FullAi/apps/api/src/server.ts`

**Regression Test**: `regression.test.ts` → `BUG-012: unknown route returns JSON 404 in the standard response envelope`

**Commit Hash**: `f899727`

---

### BUG-013 — Body JSON Rusak / Terlalu Besar Dilaporkan Sebagai HTTP 500
- **GitHub Issue**: - (Wave 2 QA)
- **Category**: API / Error Handling
- **Severity**: Medium
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**: Kesalahan dari sisi klien (JSON tidak valid, body > 1mb) dijawab sebagai kesalahan server 500, dan di mode development pesan parser mentah ikut dikirim.

**Langkah Reproduksi**:
1. `curl -i -X POST http://localhost:3000/api/motorcycles -H "Content-Type: application/json" -d '{"brand":'`
2. Kirim body JSON berukuran > 1mb ke `POST /api/motorcycles/1/recommendation`.

**Expected Result**: 400 `Format body request tidak valid` dan 413 `Ukuran body request terlalu besar`.

**Actual Result**: 500 `Unexpected end of JSON input` dan 500 `request entity too large`.

**Root Cause**: `errorHandler` mengabaikan properti `status` (4xx) milik error `express.json()`/body-parser dan memperlakukan semuanya sebagai error 500.

**Solusi yang Diterapkan**: `errorHandler` meneruskan status 4xx dari error body-parser dengan pesan bersih tanpa detail internal.

**File yang Diubah**: `Project-FullAi/apps/api/src/middleware/errorHandler.ts`

**Regression Test**: `regression.test.ts` → `BUG-013: malformed JSON body is rejected with 400, not 500`, `BUG-013: body larger than the 1mb limit is rejected with 413, not 500`

**Commit Hash**: `987dc1b`

---

### BUG-014 — Pesan Error Internal Bocor di Respons Production
- **GitHub Issue**: - (Wave 2 QA)
- **Category**: Security / Error Handling
- **Severity**: High
- **Environment**: Production
- **Status**: RESOLVED

**Deskripsi Masalah**: Pada `NODE_ENV=production`, error generik tetap mengirim `err.name` di `message` dan baris pertama `err.message` di `error`. Pesan error library/driver dapat memuat host, query, atau kredensial.

**Langkah Reproduksi**:
1. Panggil `errorHandler` dengan `new Error('connect failed: password=hunter2')` saat `NODE_ENV=production`, atau jalankan API production lalu kirim JSON rusak.
2. Respons sebelumnya: `{"message":"Terjadi kesalahan pada layanan: SyntaxError","error":["Unexpected end of JSON input"]}` / `["connect failed: password=hunter2"]`.

**Expected Result**: Production hanya mengembalikan `Terjadi kesalahan pada layanan` dengan `error: null`; detail cukup di log server (`console.error`).

**Actual Result**: Detail internal ikut terkirim ke klien.

**Root Cause**: Cabang `err instanceof Error` di `errorHandler` mengisi `errorDetails` tanpa memeriksa `isDev`.

**Solusi yang Diterapkan**: Pada production, `message` generik dan `errorDetails = null`; development tetap menampilkan detail.

**File yang Diubah**: `Project-FullAi/apps/api/src/middleware/errorHandler.ts`

**Regression Test**: `middleware/errorHandler.test.ts` → `does not leak internal error messages in production` (status `todo` dicabut)

**Commit Hash**: `cef3635`

---

### BUG-015 — Rekomendasi Salah Topik Karena Pencocokan Keyword Substring
- **GitHub Issue**: - (Wave 2 QA)
- **Category**: Business Logic
- **Severity**: Medium
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**: Keyword dicocokkan dengan `includes()`, sehingga `"matic"` cocok dengan `mati` dan `"kaki-kaki"` dengan `aki` (topik "Motor Susah Dinyalakan"). Contoh cepat bawaan halaman Rekomendasi, "mesin motor cepat panas dan indikator radiator nyala", juga menghasilkan topik susah nyala karena kata `nyala`.

**Langkah Reproduksi**:
1. `POST /api/motorcycles/:id/recommendation` dengan `{"complaint":"motor matic saya bergetar"}` atau `{"complaint":"kaki-kaki motor bunyi klotok"}`.
2. Atau klik contoh "mesin motor cepat panas ..." di halaman Rekomendasi.

**Expected Result**: Topik getaran, suara mesin, dan overheat.

**Actual Result**: Semuanya menjadi `Motor Susah Dinyalakan / Starter Berat`.

**Root Cause**: `getRecommendations` memakai `normalized.includes(keyword)` (substring), dan teks contoh di web memuat keyword milik rule lain.

**Solusi yang Diterapkan**: Keyword harus cocok sebagai kata utuh, dengan imbuhan Indonesia umum (`di-`, `me-`, `ber-`, `ke-`, `-kan`, `-an`, `-nya`, dst.). Urutan prioritas rule tidak berubah. Teks contoh overheat di web diganti menjadi "mesin motor cepat panas dan air radiator mendidih".

**File yang Diubah**:
- `Project-FullAi/apps/api/src/services/recommendation.service.ts`
- `Project-FullAi/apps/web/src/pages/RecommendationPage.tsx`

**Regression Test**: `services/recommendation.service.test.ts` (2 test `todo` dicabut) dan `regression.test.ts` → 3 test `BUG-015`

**Commit Hash**: `9e5b801` (api), `48a78d9` (web)

---

### BUG-016 — Dashboard `totalServices` Terpotong Maksimal 5
- **GitHub Issue**: - (Wave 2 QA)
- **Category**: API / Data
- **Severity**: Low
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**: `summary.totalServices` pada `GET /api/motorcycles/:id/dashboard` dihitung dari `serviceHistories.length`, padahal relasi tersebut di-query dengan `take: 5`.

**Langkah Reproduksi**: Catat 7 servis untuk satu motor, lalu panggil endpoint dashboard.

**Expected Result**: `totalServices = 7`. **Actual Result**: `totalServices = 5`.

**Root Cause**: Total dihitung dari daftar "recent" yang dibatasi 5.

**Solusi yang Diterapkan**: Menambah `_count: { select: { serviceHistories: true } }` pada query dan memakai nilai tersebut.

**File yang Diubah**:
- `Project-FullAi/apps/api/src/controllers/dashboard.controller.ts`
- `Project-FullAi/apps/api/src/controllers/dashboard.controller.test.ts` (ekspektasi bentuk query disesuaikan, test `todo` dicabut)

**Regression Test**: `controllers/dashboard.controller.test.ts` → `reports the total number of services, not just the 5 loaded for the recent list`

**Commit Hash**: `8b60284`

---

### BUG-017 — `GET /motorcycles/:id/services` Mengembalikan 200 untuk Motor yang Tidak Ada
- **GitHub Issue**: - (Wave 2 QA)
- **Category**: API / Contract
- **Severity**: Low
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**: Semua endpoint nested lain (mileage, maintenance, health-score, dashboard) menjawab 404 untuk motor yang tidak ada, tetapi endpoint services menjawab `200 []`.

**Langkah Reproduksi**: `curl -i http://localhost:3000/api/motorcycles/999999/services`.

**Expected Result**: 404 `Motor tidak ditemukan`. **Actual Result**: 200 dengan data `[]`.

**Root Cause**: `getServices` langsung memanggil `serviceHistory.findMany` tanpa mengecek motor.

**Solusi yang Diterapkan**: Menambah `motorcycle.findUnique` + 404 sebelum query servis.

**File yang Diubah**: `Project-FullAi/apps/api/src/controllers/service.controller.ts`

**Regression Test**: `controllers/service.controller.test.ts` → `getServices › responds 404 when the motorcycle does not exist` (status `todo` dicabut)

**Commit Hash**: `e3f4f63`

---

### BUG-018 — Edit Riwayat Servis Tidak Menyinkronkan Jadwal Maintenance Terkait
- **GitHub Issue**: - (Wave 2 QA)
- **Category**: Data Consistency
- **Severity**: Medium
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**: `POST` servis menyinkronkan jadwal maintenance yang cocok, tetapi `PUT /api/services/:id` tidak. Koreksi km/tanggal servis membuat jadwal tetap memakai nilai lama, sehingga status dan health score salah.

**Langkah Reproduksi**:
1. Buat jadwal "Ganti Oli", lalu catat servis "Ganti Oli" di 9.000 KM (jadwal tersinkron ke 9.000).
2. Edit servis tersebut menjadi 11.000 KM.
3. `GET /api/motorcycles/:id/maintenance` → `lastServiceMileage` masih 9.000.

**Expected Result**: Jadwal ikut menjadi 11.000 KM dan tanggal baru.

**Actual Result**: Jadwal tidak berubah.

**Root Cause**: `updateService` tidak memiliki logika sinkronisasi jadwal.

**Solusi yang Diterapkan**: Setelah update (jika km/tanggal/jenis berubah), jadwal dengan jenis yang cocok diperbarui. Ini hanya berlaku jika jadwal tersebut berasal dari servis ini atau servis ini kini sama/lebih baru (berdasarkan km), sehingga edit servis lama tidak memundurkan jadwal.

**File yang Diubah**: `Project-FullAi/apps/api/src/controllers/service.controller.ts`

**Regression Test**: `controllers/service.controller.test.ts` → `resyncs the matching maintenance schedule when service km and date change` (status `todo` dicabut) dan `regression.test.ts` → `BUG-018: editing an older service does not roll back a schedule synced from a newer one`

**Commit Hash**: `ba9a8d3`

---

### BUG-019 — `z.coerce` Mengubah Input Kosong/`null`/Boolean Menjadi 0 atau Tanggal 1970
- **GitHub Issue**: - (Wave 2 QA)
- **Category**: Validation
- **Severity**: Medium
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**: `z.coerce.number()` mengubah `""`/`null`/`false` menjadi `0`, dan `z.coerce.date()` mengubah `false` menjadi `1970-01-01`. Input kosong tersimpan diam-diam sebagai 0 KM atau tanggal 1970.

**Langkah Reproduksi**:
1. `POST /api/motorcycles` dengan `"currentMileage": null` → lolos validasi sebagai 0.
2. `POST /api/motorcycles/:id/maintenance` dengan `"lastServiceMileage": ""` → 0.
3. `POST /api/motorcycles/:id/services` dengan `"mileage": ""` → 0.
4. `POST /api/motorcycles/:id/mileage` dengan `"recordedAt": false` → 1970-01-01.

**Expected Result**: HTTP 400 validasi gagal. **Actual Result**: Diterima sebagai 0 / 1970.

**Root Cause**: Guard `preprocess` yang sudah ada di `mileage.schema.ts` tidak diterapkan di schema motor (null), servis, maintenance, dan `recordedAt`.

**Solusi yang Diterapkan**: `preprocess` yang sama (`''`/`null`/boolean/array → `NaN`) untuk km motor, km servis (create & update), dan `lastServiceMileage` (create & update). `recordedAt` boolean/array → tanggal tidak valid.

**File yang Diubah**:
- `Project-FullAi/apps/api/src/schemas/motorcycle.schema.ts`
- `Project-FullAi/apps/api/src/schemas/mileage.schema.ts`
- `Project-FullAi/apps/api/src/schemas/service.schema.ts`
- `Project-FullAi/apps/api/src/schemas/maintenance.schema.ts`

**Regression Test**: 4 test `todo` di `src/schemas/*.schema.test.ts` dicabut, ditambah `regression.test.ts` → 3 test `BUG-019` (schema update, nilai boolean, dan nilai sah seperti 0 tetap diterima)

**Commit Hash**: `9e97f3a`

---

### BUG-020 — Kartu Overdue Dashboard Menampilkan "Terlewat X KM" Padahal Masih Tersisa
- **GitHub Issue**: - (Wave 2 QA)
- **Category**: UI / Display
- **Severity**: Medium
- **Environment**: Local & Production
- **Status**: RESOLVED

**Deskripsi Masalah**: Status `OVERDUE` dapat dipicu oleh km **atau** waktu. Kartu dashboard selalu menulis `Terlewat |remainingKm| KM atau |remainingDays| hari`. Jadwal yang telat karena waktu, tetapi km-nya masih tersisa 1.500, ditampilkan sebagai "Terlewat 1.500 KM".

**Langkah Reproduksi**:
1. Buat jadwal dengan `intervalKm` besar (mis. 5.000), `lastServiceMileage` = km saat ini, `intervalDays` = 30, dan `lastServiceDate` 40 hari lalu.
2. Buka Dashboard → kartu "Perhatian: Perawatan Melewati Batas".

**Expected Result**: "Terlewat 10 hari". **Actual Result**: "Terlewat 5.000 KM atau 10 hari".

**Root Cause**: `Math.abs()` dipakai pada kedua nilai tanpa memeriksa tanda (positif = masih tersisa).

**Solusi yang Diterapkan**: Hanya batas yang benar-benar terlewati (`<= 0`) yang ditampilkan, digabung dengan "dan".

**File yang Diubah**: `Project-FullAi/apps/web/src/pages/DashboardPage.tsx`

**Regression Test**: Web belum memiliki test runner (dan dilarang menambah library). Verifikasi dilakukan dengan `npm run build` + `npm run lint`. Skenario masuk daftar E2E Wave 3.

**Commit Hash**: `62ba6c0`

---

### BUG-021 — Tanggal Form Memakai Tanggal UTC: Default "Kemarin" dan Riwayat Kilometer "+-500 KM"
- **GitHub Issue**: - (Wave 2 QA)
- **Category**: UI / Date Handling
- **Severity**: Medium
- **Environment**: Local & Production (pengguna WIB, UTC+7)
- **Status**: RESOLVED

**Deskripsi Masalah**:
1. Default input tanggal (`new Date().toISOString().split('T')[0]`) adalah tanggal UTC, sehingga antara 00:00–07:00 WIB terisi tanggal kemarin.
2. Tanggal yang dipilih dikirim sebagai `new Date('YYYY-MM-DD')`, yaitu 00:00 UTC (07:00 WIB). Catatan km "hari ini" mendapat timestamp lebih awal daripada catatan yang dibuat sebelumnya hari itu (mis. saat motor didaftarkan pukul 10:00 WIB). Riwayat yang diurutkan `recordedAt desc` lalu terbalik, dan kolom "Kenaikan Jarak" menampilkan `+-500 KM`. Pencatatan servis hari ini mengalami hal serupa karena juga membuat MileageRecord.

**Langkah Reproduksi**:
1. Pukul 10:00 WIB, daftarkan motor dengan 1.000 KM.
2. Di halaman Kilometer, catat 1.500 KM dengan tanggal hari ini (default).
3. Tabel riwayat: baris teratas 1.000 KM dengan "+-500 KM", dan 1.500 KM tercatat sebagai "Pencatatan awal".

**Expected Result**: 1.500 KM di atas dengan "+500 KM".

**Actual Result**: Urutan terbalik dan selisih negatif.

**Root Cause**: Konversi tanggal di web memakai UTC, bukan tanggal kalender lokal.

**Solusi yang Diterapkan**: Helper `src/utils/date.ts`: `toDateInputValue()` (tanggal lokal untuk default dan modal edit) dan `dateInputToISOString()` (tanggal hari ini dikirim sebagai waktu sekarang; tanggal lampau tetap seperti sebelumnya). Dipakai di halaman Kilometer, Servis, dan Maintenance.

**File yang Diubah**:
- `Project-FullAi/apps/web/src/utils/date.ts` (baru)
- `Project-FullAi/apps/web/src/pages/MileagePage.tsx`
- `Project-FullAi/apps/web/src/pages/ServicesPage.tsx`
- `Project-FullAi/apps/web/src/pages/MaintenancePage.tsx`

**Regression Test**: Web belum memiliki test runner. Perilaku dibuktikan dengan skrip `tsx` di `TZ=Asia/Jakarta` (02:00 WIB: lama `2026-11-28`, baru `2026-11-29`; stempel lama 00:00Z < 03:00Z → urutan terbalik). Build dan lint web lulus. Skenario masuk daftar E2E Wave 3.

**Commit Hash**: `d0f5110`

---

### BUG-022 — Respons Error Production Membocorkan Host dan Username Database pada Error Inisialisasi Prisma
- **GitHub Issue**: - (tidak ada issue GitHub)
- **Category**: Security / Error Handling
- **Severity**: High
- **Environment**: Production
- **Status**: RESOLVED

**Deskripsi Masalah**: Pada `NODE_ENV=production`, error `PrismaClientInitializationError` mengirim `err.message` ke klien. Pesan tersebut memuat host dan username database (pesan autentikasi TiDB).

**Expected Result**: Respons production tidak memuat host, username, atau detail koneksi database.

**Actual Result**: Detail pesan inisialisasi Prisma ikut tampil di field `error` respons production.

**Root Cause**: Cabang `PrismaClientInitializationError` dan `PrismaClientRustPanicError` di `errorHandler` mengisi `errorDetails` tanpa memeriksa `isDev`.

**Solusi yang Diterapkan**: `errorDetails` hanya diisi di luar production (`isDev`); di production bernilai `null`. Pesan `message` tetap berisi kode error (mis. `NO_CODE`) tanpa detail koneksi.

**File yang Diubah**:
- `Project-FullAi/apps/api/src/middleware/errorHandler.ts`
- `Project-FullAi/apps/api/src/middleware/errorHandler.test.ts`

**Regression Test**: `middleware/errorHandler.test.ts` (diperbarui untuk memeriksa respons production dan development).

**Commit Hash**: `47c5c54`

---

### BUG-023 — Test `updateService` (Mileage) Lulus Walau Handler Error karena Lookup Jadwal Tidak Di-stub
- **GitHub Issue**: - (tidak ada issue GitHub)
- **Category**: Test Quality
- **Severity**: Low
- **Environment**: Local & CI
- **Status**: RESOLVED

**Deskripsi Masalah**: Test mileage pada `updateService` dinyatakan lulus, padahal handler melempar error karena pemanggilan `maintenanceSchedule.findMany` tidak di-stub pada mock Prisma. Test tidak memverifikasi status respons sehingga kegagalan tersembunyi.

**Root Cause**: Mock Prisma tidak lengkap untuk jalur `updateService`, dan assertion tidak memastikan respons sukses.

**Solusi yang Diterapkan**: Lookup `maintenanceSchedule` di-stub pada test, dan test mengassert respons sukses secara eksplisit.

**File yang Diubah**: `Project-FullAi/apps/api/src/controllers/service.controller.test.ts`

**Regression Test**: `controllers/service.controller.test.ts` → test mileage `updateService`.

**Commit Hash**: `c552e6f`

---

> **Catatan keamanan (3e11beb)**: Versi sebelumnya dari dokumen ini memuat host dan username database TiDB pada contoh pesan error BUG-001. Nilai tersebut sudah disunting pada commit `3e11beb`. Password tidak pernah tercantum di dokumen ini. Kredensial database telah dirotasi oleh pemilik proyek, `DATABASE_URL` di Vercel diperbarui, dan lingkungan Production serta Preview kini memakai database terpisah. Dokumen ini tidak memuat nilai rahasia apa pun.

---

## 6. Riwayat Perbaikan
1. Mengidentifikasi kelemahan logika bisnis dan celah validasi pada seluruh router API.
2. Memperbaiki logika kontroler `motorcycle`, `mileage`, `service`, `maintenance`, `dashboard`, `healthScore`, dan `recommendation`.
3. Menambahkan unit test baru untuk `recommendation.schema.test.ts` (menguji batas minimum 3 karakter dan maksimum 500 karakter).
4. Menjalankan seluruh test suite backend: **51 dari 51 test lulus (100% PASS)**.
5. Menjalankan build verifikasi backend (`npm run build`): **PASS tanpa error TypeScript**.
6. Menjalankan build verifikasi frontend (`npm run build`): **PASS tanpa error Vite/TypeScript**.

---

## 7. Hasil Pengujian Setelah Perbaikan

### A. Unit Test Backend
```text
> node --import tsx --test src/schemas/*.test.ts src/services/*.test.ts

ℹ tests 51
ℹ suites 0
ℹ pass 51
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 667.4527
```

### B. Build Status
- **Backend API (`apps/api`)**: `prisma generate && tsc --noEmit` -> **BERHASIL (Exit Code 0)**
- **Frontend Web (`apps/web`)**: `tsc -b && vite build` -> **BERHASIL (Exit Code 0)**

---

## 8. Status GitHub Issues

| Issue Ref | Judul | Status GitHub | Catatan Resolusi |
|---|---|---|---|
| Issue #1 | [BUG-001] TiDB Cloud Authentication Handshake Failed | OPEN (belum diverifikasi penutupannya) | Kredensial sudah dirotasi dan `DATABASE_URL` di Vercel diperbarui; production `GET /api/motorcycles` HTTP 200 |
| Issue #2 | [BUG-002] Odometer Regression in Service Mileage | CLOSED | Validasi `mileage < currentMileage` diimplementasikan |
| Issue #3 | [BUG-003] Service Mileage Update Desynchronization | CLOSED | Sinkronisasi `motorcycle.currentMileage` diimplementasikan |
| Issue #4 | [BUG-004] Maintenance Last Service Mileage Exceeds Current Odometer | CLOSED | Validasi batas atas odometer diimplementasikan |
| Issue #5 | [BUG-005] Motorcycle Profile Mileage Update Missing History Record | CLOSED | Pencatatan otomatis ke `mileageRecord` diimplementasikan |
| Issue #6 | [BUG-006] Unauthorized Odometer Reduction via Profile Update | CLOSED | Pengecekan pengurangan odometer diimplementasikan |
| Issue #7 | [BUG-007] Non-Deterministic Query Ordering on Identical Timestamps | CLOSED | Penambahan secondary sort key `id: desc` |
| Issue #8 | [BUG-008] Unrestricted Future Dates for Service and Mileage | CLOSED | Batasan validasi tanggal `Date.now() + 60000` |
| Issue #9 | [BUG-009] Unbounded Recommendation Complaint Input Length | CLOSED | Pembatasan teks keluhan maks 500 karakter |
| Issue #10 | [BUG-010] Unhandled Non-Positive Parameter IDs | CLOSED | Pengecekan `id <= 0` pada semua router controller |
| Issue #11 | [BUG-011] Potential Orphan Child Records on Motorcycle Deletion | CLOSED | Transaksi atomik cascade cleanup diimplementasikan |

---

## 9. Deployment Verification
- **Production Frontend**: [https://smart-motorcycle-web.vercel.app/](https://smart-motorcycle-web.vercel.app/) (Aktif & responsif)
- **Production Backend**: [https://smart-motorcycle-api.vercel.app/](https://smart-motorcycle-api.vercel.app/)
  - Endpoint Root `/`: **HTTP 200 OK** (`{"message":"Smart Motorcycle API is running"}`)
  - Endpoint `/api/motorcycles`: **HTTP 200** setelah rotasi kredensial dan pembaruan `DATABASE_URL` (BUG-001 RESOLVED).

---

## 10. Kesimpulan
- **Total Masalah/Bug Teridentifikasi**: 11 Bug
- **Total Bug Diselesaikan di Kode**: 10 Bug (100% bug kode internal terselesaikan dan teruji)
- **Tindakan Manual**: Selesai (rotasi password TiDB dan pembaruan `DATABASE_URL` di Vercel). Tidak ada tindakan manual yang tersisa untuk BUG-001.
- Seluruh unit test, type-checking, dan build frontend/backend telah diverifikasi dengan bukti aktual.
- Temuan yang belum diperbaiki dicatat sebagai backlog di bagian 11.

---

## 11. Known Issues / Backlog

Temuan berikut telah teridentifikasi tetapi **belum diperbaiki**. Didokumentasikan agar transparan; tidak termasuk lingkup perbaikan P11.

| ID | Temuan | Catatan |
|---|---|---|
| F-2 | CORS mengizinkan origin mana pun dengan `credentials: true` | Disengaja untuk kebutuhan reviewer; tidak ada autentikasi; severity Low |
| F-3 | Catatan kilometer dengan tanggal mundur dapat bernilai lebih tinggi daripada catatan yang lebih baru | Sebagian (P13): tampilan selisih tidak lagi `+-` dan anomali ditandai (BUG-038). Penyebab data tetap backlog |
| F-4 | Mengedit servis yang menaikkan `currentMileage` tidak membuat catatan kilometer; penulisan multi-langkah tidak transaksional | Sebagian (P13): `createService`, `updateMotorcycle`, `addMileageRecord` kini atomik (BUG-032). Edit servis tanpa catatan kilometer tetap backlog |
| F-5 | Tidak ada batas atas untuk km dan interval (overflow INT di atas 2.147.483.647) | RESOLVED di P13 (BUG-026) |
| F-6 | Endpoint rekomendasi memeriksa keberadaan motor sebelum memvalidasi body | Backlog |
| F-7 | UX: input angka tidak bisa dikosongkan; textarea keluhan belum memiliki `maxLength=500` | Sebagian: `maxLength` keluhan sudah ada (BUG-035). Input angka tak bisa dikosongkan tetap backlog |
| L10 | Pergeseran tanggal untuk pengguna di zona waktu UTC negatif saat mengedit tanggal servis/maintenance | Backlog |


---

## 12. Audit P13 — Project Review (BUG-024 s.d. BUG-041)

Sumber: 4 reviewer read-only pada `v1.2_dev` (API, Web, Keamanan, Test/CI/Dokumen), lalu uji UI Playwright di Preview. Triage lengkap: `docs/P13_FINDINGS.md`. Laporan: `P13_REPORT.md`.

> **Catatan penomoran:** kolom "Issue" di bagian ini adalah GitHub Issue **#1–#18 yang dibuat di P13** (nomor Issue = nomor urut P13-NN). Referensi "Issue #1–#11" pada tabel di bagian 4 dan 8 berasal dari penomoran audit P11 dan **tidak sama** dengan Issue GitHub bernomor sama di P13.

| Bug ID | P13 | Issue | Judul | Severity | Commit perbaikan | Status |
|---|---|---|---|---|---|---|
| BUG-024 | P13-01 | #1 | 500 pada request pertama setelah cold start (cabang adapter TiDB tak pernah jalan, tanpa TLS URL/timeout) | High | `89eb4ad` | Diperbaiki di kode (cabang adapter dihapus, URL TLS + timeout, init error → 503), **Issue #1 masih OPEN**: cold start belum terbukti sembuh, penyebab akar belum dikonfirmasi dengan log Vercel, tanpa retry |
| BUG-025 | P13-02 | #2 | `intervalDays` tanpa batas atas → Invalid Date → endpoint motor 500 permanen | High | `dec5734` | RESOLVED |
| BUG-026 | P13-03 | #3 | Tidak ada batas input (string, angka, tanggal, ID `1abc`) | Medium | `48bd83b` | RESOLVED (termasuk F-5) |
| BUG-027 | P13-04 | #4 | Coercion diam-diam (tanggal `null` → 1970, `cost` `null` → 0) | Medium | `4548020` | RESOLVED |
| BUG-028 | P13-05 | #5 | Dashboard "maintenance terdekat" hanya diurutkan dari km | Medium | `86910a0` | RESOLVED |
| BUG-029 | P13-06 | #6 | Servis bertanggal mundur memundurkan jadwal | Medium | `f90e5a3` | RESOLVED |
| BUG-030 | P13-07 | #7 | Pencocokan servis↔jadwal memakai `includes` dua arah | Medium | `3e5c0ce` | RESOLVED |
| BUG-031 | P13-08 | #8 | Rekomendasi tidak mengenali "memanas", "mengerem", "menarik" | Medium | `d090f97` | RESOLVED |
| BUG-032 | P13-09 | #9 | Penulisan multi-langkah tidak atomik | Medium | `4bd0112`, `155cb3a` | RESOLVED (`createService`, `updateMotorcycle`, `addMileageRecord`) |
| BUG-033 | P13-10 | #10 | Gagal memuat daftar motor tampil sebagai "Belum ada motor" | Medium | `78ee56a`, `e87ba12` | RESOLVED (terbukti Playwright) |
| BUG-034 | P13-11 | #11 | Respons basi menimpa data motor aktif; muat ulang ganda | Medium | `389ec02` | RESOLVED (terbukti Playwright) |
| BUG-035 | P13-12 | #12 | Teks panjang tanpa spasi merusak layout; input tanpa `maxLength` | Medium | `c68a7fa`, `8120e87`, `fd8fa6c` | RESOLVED (terbukti Playwright 79/79 pada `42c01d0`) |
| BUG-036 | P13-13 | #13 | Navbar meluap di 375 px | Medium | `c17caa5`, `e87ba12` | RESOLVED (terbukti Playwright di 375 dan 320 px) |
| BUG-037 | P13-14 | #14 | Hasil rekomendasi basi setelah ganti motor atau gagal | Medium | `81ad857` | RESOLVED (terbukti Playwright) |
| BUG-038 | P13-15 | #15 | Selisih km tampil `+-1,500 KM` dan `+0 KM` | Medium | `977d175` | RESOLVED (terbukti Playwright) |
| BUG-039 | P13-16 | #16 | Aksesibilitas dasar (fokus modal, label, drawer, toast) | Medium | `4ba793f`, `57307e8`, `9a61fd3` | RESOLVED (terbukti Playwright; pembaca layar tidak diuji) |
| BUG-040 | P13-17 | #17 | CI tidak berjalan untuk `main`; tanpa concurrency/timeout/lint web | Medium | `d300add` | RESOLVED (terbukti: CI pada `main` run 46887245260 sukses, `deploy-preview` dilewati) |
| BUG-041 | P13-18 | #18 | Dokumen usang/tidak jujur (48 test, DEMO_SCRIPT, Node, SEC-001, terminal-test.html) | Medium | `49956ba`, `301b323` | RESOLVED |

### Temuan tambahan dari uji UI Playwright (diperbaiki dalam siklus yang sama)

| Temuan | Commit | Status |
|---|---|---|
| Label di modal "Motor Baru" tidak terhubung ke input | `9a61fd3` | RESOLVED |
| Dropdown motor melebar (2764 px di desktop) untuk nama panjang; teks Navbar "Belum ada motor" saat loading/error | `e87ba12` | RESOLVED |
| Textarea catatan servis tanpa `maxLength` | `8120e87` | RESOLVED |
| Judul nama motor di Dashboard melebar karena flex item tanpa `min-w-0` | `fd8fa6c` | RESOLVED (terbukti Playwright 79/79 pada `42c01d0`) |

### Backlog P13 (tidak dikerjakan)

16 temuan Should (Low) dan item Backlog/Manual dicatat di `docs/P13_FINDINGS.md` bagian 2 dan 3, antara lain: tanpa autentikasi/rate limit (risiko diterima), IP access list TiDB dan user DB berhak minimal (tugas manual pemilik), pin action ke SHA, retry cold start, dan penanganan khusus 409/503 di web.
