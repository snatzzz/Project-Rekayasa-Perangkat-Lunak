# P11 Test Plan — target ≥ 200 unit test bermakna

Runner: `node --import tsx --test` + `node:assert/strict`. Lokasi: test di samping file sumber (`*.test.ts`).
Baseline: 51 test (48 aktif + 3 dari `recommendation.schema.test.ts` yang dipulihkan dari `186e68e`).
Target total: **254** (buffer 54 di atas batas 200 agar test lemah bisa dibuang saat review).

## A. Schema Zod — agen `haiku` (84)
| File | Ada | Target | Fokus |
|---|---|---|---|
| `schemas/motorcycle.schema.test.ts` | 6 | 20 | field wajib, tahun min/max, km negatif, plat, trim, partial update |
| `schemas/mileage.schema.test.ts` | 10 | 18 | km negatif/desimal/string, tanggal masa depan, coerce |
| `schemas/service.schema.test.ts` | 7 | 18 | tanggal, biaya negatif, km, deskripsi kosong/panjang |
| `schemas/maintenance.schema.test.ts` | 7 | 18 | interval km/hari, minimal salah satu interval, enum |
| `schemas/recommendation.schema.test.ts` | 3 | 10 | min 3 non-spasi, max 500, trim, tipe salah |

## B. Service (pure logic) — agen `sonnet` (64)
| File | Ada | Target | Fokus |
|---|---|---|---|
| `services/maintenanceCalculation.service.test.ts` | 7 | 22 | batas UPCOMING/DUE_SOON(10%/7h)/DUE(5%/3h)/OVERDUE, km vs tanggal, data null |
| `services/healthScore.service.test.ts` | 5 | 20 | clamp 0–100, bobot per status, tanpa jadwal, penjelasan (explainable) |
| `services/recommendation.service.test.ts` | 6 | 22 | tiap keluhan → rule, multi-keluhan, case-insensitive, tidak dikenal, disclaimer |

## C. Controller (mock Prisma, `mock.method` dari `node:test`) — agen `sonnet` (92)
| File baru | Fungsi | Target | Fokus |
|---|---|---|---|
| `controllers/motorcycle.controller.test.ts` | getAll, getById, create, update, delete | 22 | ID invalid/≤0, 404, 400 Zod, km turun ditolak, sinkron mileageRecord |
| `controllers/mileage.controller.test.ts` | getMileageRecords, addMileageRecord | 12 | km < current ditolak, update currentMileage, 404 |
| `controllers/service.controller.test.ts` | get, create, update, delete | 20 | sinkron ke maintenance schedule, 404, validasi |
| `controllers/maintenance.controller.test.ts` | get, create, update, delete | 18 | status real-time terhitung, 404, validasi |
| `controllers/healthScore.controller.test.ts` | getMotorcycleHealthScore | 6 | ID invalid, 404, urutan jadwal |
| `controllers/recommendation.controller.test.ts` | getMotorcycleRecommendation | 7 | keluhan kosong/<3/>500, 404, sukses |
| `controllers/dashboard.controller.test.ts` | getDashboardData | 7 | motor kosong, agregasi, 404 |

## D. Utils & Middleware — agen `sonnet` (14)
| File baru | Target | Fokus |
|---|---|---|
| `utils/response.test.ts` | 6 | bentuk `sendSuccess`/`sendError`, status code default/custom |
| `middleware/errorHandler.test.ts` | 8 | ZodError→400, Prisma P2025→404, prod tidak bocorkan detail/secret |

## Aturan
1. Glob `npm test` diperluas mencakup `src/controllers/*.test.ts src/utils/*.test.ts src/middleware/*.test.ts src/tests/*.test.ts`.
2. Controller test tidak boleh menyentuh DB nyata; `DATABASE_URL` tidak di-set di CI.
3. Satu test = satu perilaku. Test yang menemukan bug → catat di `issues.md`, perbaiki minimal, test jadi hijau.
4. Risiko: mocking delegate Prisma 5 di ESM. Bila gagal 2× → eskalasi `opus` (Two-Strike Rule).
