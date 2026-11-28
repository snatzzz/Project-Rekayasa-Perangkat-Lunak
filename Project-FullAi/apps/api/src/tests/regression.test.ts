// Wave 2 QA regression tests. Every test here reproduces a bug recorded in issues.md.
// No real database is ever used: DATABASE_URL points at an unreachable dummy host and
// any Prisma call a test needs is replaced with mock.method().
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'

// Must be set before server.ts (and utils/prisma.ts) is imported. dotenv never overrides
// variables that already exist, so a local .env cannot point these tests at a real database.
process.env.DATABASE_URL = 'mysql://regression:regression@127.0.0.1:1/regression_test'
process.env.NODE_ENV = 'production'
process.env.VERCEL = '1' // keeps server.ts from calling app.listen() on import

const { default: app } = await import('../server.js')
const { getRecommendations } = await import('../services/recommendation.service.js')
const { updateService } = await import('../controllers/service.controller.js')
const { updateMotorcycleSchema } = await import('../schemas/motorcycle.schema.js')
const { createMileageSchema } = await import('../schemas/mileage.schema.js')
const { createServiceSchema, updateServiceSchema } = await import('../schemas/service.schema.js')
const { createMaintenanceSchema, updateMaintenanceSchema } = await import('../schemas/maintenance.schema.js')
const { invoke, stubPrisma, restorePrisma, daysAgo, makeMotorcycle, makeSchedule } = await import(
  '../controllers/testHelpers.js'
)

let server: Server
let baseUrl = ''

before(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
      resolve()
    })
  })
})

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

// BUG-012: unknown routes returned Express' HTML "Cannot GET" page instead of the JSON envelope
test('BUG-012: unknown route returns JSON 404 in the standard response envelope', async () => {
  const res = await fetch(`${baseUrl}/api/tidak-ada`)

  assert.equal(res.status, 404)
  assert.match(res.headers.get('content-type') ?? '', /application\/json/)
  const body = await res.json()
  assert.equal(body.success, false)
  assert.equal(body.message, 'Endpoint tidak ditemukan')
})

// BUG-013: body-parser errors (malformed JSON, oversized body) were reported as HTTP 500
test('BUG-013: malformed JSON body is rejected with 400, not 500', async () => {
  const res = await fetch(`${baseUrl}/api/motorcycles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"brand":',
  })

  assert.equal(res.status, 400)
  const body = await res.json()
  assert.deepEqual(body, { success: false, message: 'Format body request tidak valid', error: null })
})

test('BUG-013: body larger than the 1mb limit is rejected with 413, not 500', async () => {
  const res = await fetch(`${baseUrl}/api/motorcycles/1/recommendation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ complaint: 'a'.repeat(1_100_000) }),
  })

  assert.equal(res.status, 413)
  const body = await res.json()
  assert.equal(body.success, false)
  assert.equal(body.message, 'Ukuran body request terlalu besar')
})

// BUG-015: substring keyword matching sent complaints to the wrong rule
// ("matic" -> "mati", and the web quick sample for overheating -> hard_start via "nyala")
test('BUG-015: every quick-sample complaint offered by the web UI maps to its own topic', () => {
  const samples: Array<[string, string]> = [
    ['motor susah dinyalakan saat pagi', 'Motor Susah Dinyalakan / Starter Berat'],
    ['motor bergetar dan gredek di rpm rendah', 'Motor Bergetar / Gredek di Kecepatan Rendah'],
    ['rem terasa kurang pakem dan berdecit', 'Rem Kurang Pakem / Berdecit'],
    ['tarikan motor terasa berat dan loyo', 'Tarikan Berat / Tenaga Ngempos'],
    ['suara mesin kasar dan ngelitik', 'Suara Mesin Kasar / Berisik / Ngelitik'],
    ['stang kemudi oleng dan tidak stabil', 'Stang Kemudi Oleng / Tidak Stabil'],
    ['mesin motor cepat panas dan air radiator mendidih', 'Mesin Cepat Panas / Indikator Overheat Menyala'],
  ]

  for (const [complaint, topic] of samples) {
    assert.equal(getRecommendations(complaint).matchedTopic, topic, complaint)
  }
})

test('BUG-015: "motor matic cepat panas" is an overheating complaint, not hard_start', () => {
  assert.equal(
    getRecommendations('motor matic cepat panas').matchedTopic,
    'Mesin Cepat Panas / Indikator Overheat Menyala'
  )
})

test('BUG-015: whole-word matching still accepts affixed and suffixed forms', () => {
  assert.equal(getRecommendations('mesinnya kepanasan').matchedTopic, 'Mesin Cepat Panas / Indikator Overheat Menyala')
  assert.equal(getRecommendations('motor overheating').matchedTopic, 'Mesin Cepat Panas / Indikator Overheat Menyala')
  assert.equal(getRecommendations('susah menyalakan mesin').matchedTopic, 'Motor Susah Dinyalakan / Starter Berat')
  assert.equal(getRecommendations('remnya tidak pakem').matchedTopic, 'Rem Kurang Pakem / Berdecit')
})

// BUG-018: editing a service never re-synced its maintenance schedule. The fix must not let an
// edit of an *older* service roll the schedule back to stale values.
test('BUG-018: editing an older service does not roll back a schedule synced from a newer one', async () => {
  try {
    const oldService = {
      id: 1,
      motorcycleId: 1,
      serviceType: 'Ganti Oli',
      serviceDate: daysAgo(200),
      mileage: 5000,
      cost: 50000,
      notes: null,
      createdAt: daysAgo(200),
    }
    stubPrisma('serviceHistory', 'findUnique', async () => ({ ...oldService, motorcycle: makeMotorcycle() }))
    stubPrisma('serviceHistory', 'update', async () => ({ ...oldService, mileage: 5100 }))
    stubPrisma('maintenanceSchedule', 'findMany', async () => [
      makeSchedule({ id: 9, maintenanceType: 'Ganti Oli', lastServiceMileage: 9000 }),
    ])
    const updateSchedule = stubPrisma('maintenanceSchedule', 'update', async () => makeSchedule({ id: 9 }))

    const { res } = await invoke(updateService, { params: { id: '1' }, body: { mileage: 5100 } })

    assert.equal(res.statusCode, 200)
    assert.equal(updateSchedule.mock.callCount(), 0)
  } finally {
    restorePrisma()
  }
})

// BUG-019: z.coerce silently turned blank/null/boolean km values into 0 and false dates into 1970
test('BUG-019: update schemas reject null or blank km instead of storing 0', () => {
  assert.equal(updateMotorcycleSchema.safeParse({ currentMileage: null }).success, false)
  assert.equal(updateServiceSchema.safeParse({ mileage: '' }).success, false)
  assert.equal(updateServiceSchema.safeParse({ mileage: null }).success, false)
  assert.equal(updateMaintenanceSchema.safeParse({ lastServiceMileage: '  ' }).success, false)
  assert.equal(updateMaintenanceSchema.safeParse({ lastServiceMileage: null }).success, false)
})

test('BUG-019: create schemas reject boolean km and boolean/array dates', () => {
  const service = { serviceType: 'Ganti Oli', serviceDate: '2026-01-10', cost: 50000 }
  const schedule = { maintenanceType: 'Ganti Oli', intervalKm: 2000, intervalDays: 60, lastServiceDate: '2026-01-10' }

  assert.equal(createServiceSchema.safeParse({ ...service, mileage: true }).success, false)
  assert.equal(createMaintenanceSchema.safeParse({ ...schedule, lastServiceMileage: false }).success, false)
  assert.equal(createMileageSchema.safeParse({ mileage: 1000, recordedAt: true }).success, false)
  assert.equal(createMileageSchema.safeParse({ mileage: 1000, recordedAt: [] }).success, false)
})

test('BUG-019: legitimate values (including 0 and numeric strings) are still accepted', () => {
  assert.equal(updateMotorcycleSchema.safeParse({ currentMileage: 0 }).success, true)
  assert.equal(updateServiceSchema.safeParse({ mileage: '12000' }).success, true)
  assert.equal(updateMaintenanceSchema.safeParse({ lastServiceMileage: 0 }).success, true)
  assert.equal(createMileageSchema.safeParse({ mileage: 1000, recordedAt: '2026-01-10' }).success, true)
})
