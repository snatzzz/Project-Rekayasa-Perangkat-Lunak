import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  createServiceSchema,
  updateServiceSchema,
} from './service.schema.js'

const validService = {
  serviceType: 'Ganti Oli Mesin',
  serviceDate: '2026-03-20T10:00:00.000Z',
  mileage: 12000,
  cost: 75000,
  notes: 'Menggunakan oli MPX2',
}

test('accepts valid service data', () => {
  const result = createServiceSchema.safeParse(validService)
  assert.equal(result.success, true)
  if (result.success) {
    assert.equal(result.data.serviceType, 'Ganti Oli Mesin')
    assert.equal(result.data.mileage, 12000)
    assert.equal(result.data.cost, 75000)
    assert.equal(result.data.notes, 'Menggunakan oli MPX2')
    assert.ok(result.data.serviceDate instanceof Date)
  }
})

test('accepts valid service data with optional notes omitted or null', () => {
  const resultOmitted = createServiceSchema.safeParse({
    serviceType: 'Servis Ringan',
    serviceDate: '2026-03-20',
    mileage: 15000,
    cost: 50000,
  })
  assert.equal(resultOmitted.success, true)

  const resultNull = createServiceSchema.safeParse({
    serviceType: 'Servis Ringan',
    serviceDate: '2026-03-20',
    mileage: 15000,
    cost: 50000,
    notes: null,
  })
  assert.equal(resultNull.success, true)
})

test('rejects empty or whitespace-only serviceType', () => {
  const result = createServiceSchema.safeParse({
    ...validService,
    serviceType: '   ',
  })
  assert.equal(result.success, false)
})

test('rejects negative mileage in service', () => {
  const result = createServiceSchema.safeParse({
    ...validService,
    mileage: -500,
  })
  assert.equal(result.success, false)
})

test('rejects negative cost in service', () => {
  const result = createServiceSchema.safeParse({
    ...validService,
    cost: -10000,
  })
  assert.equal(result.success, false)
})

test('rejects invalid service date format', () => {
  const result = createServiceSchema.safeParse({
    ...validService,
    serviceDate: 'invalid-date',
  })
  assert.equal(result.success, false)
})

test('accepts valid partial update on service', () => {
  const result = updateServiceSchema.safeParse({
    cost: 85000,
    notes: 'Pembersihan filter udara tambahan',
  })
  assert.equal(result.success, true)
  if (result.success) {
    assert.equal(result.data.cost, 85000)
  }
})

test('trims surrounding whitespace from serviceType', () => {
  const result = createServiceSchema.safeParse({
    ...validService,
    serviceType: '  Ganti Oli Mesin  ',
  })

  assert.equal(result.success, true)
  if (result.success) {
    assert.equal(result.data.serviceType, 'Ganti Oli Mesin')
  }
})

test('rejects create without serviceType', () => {
  const result = createServiceSchema.safeParse({
    ...validService,
    serviceType: undefined,
  })

  assert.equal(result.success, false)
})

test('rejects create without serviceDate', () => {
  const result = createServiceSchema.safeParse({
    ...validService,
    serviceDate: undefined,
  })

  assert.equal(result.success, false)
})

test('accepts zero mileage (lower boundary)', () => {
  const result = createServiceSchema.safeParse({
    ...validService,
    mileage: 0,
  })

  assert.equal(result.success, true)
})

test('rejects non-integer mileage in service', () => {
  const result = createServiceSchema.safeParse({
    ...validService,
    mileage: 1200.5,
  })

  assert.equal(result.success, false)
})

test('accepts zero cost (lower boundary)', () => {
  const result = createServiceSchema.safeParse({
    ...validService,
    cost: 0,
  })

  assert.equal(result.success, true)
})

test('coerces numeric string cost into a number', () => {
  const result = createServiceSchema.safeParse({
    ...validService,
    cost: '75000',
  })

  assert.equal(result.success, true)
  if (result.success) {
    assert.equal(result.data.cost, 75000)
  }
})

test('trims surrounding whitespace from notes', () => {
  const result = createServiceSchema.safeParse({
    ...validService,
    notes: '  catatan servis  ',
  })

  assert.equal(result.success, true)
  if (result.success) {
    assert.equal(result.data.notes, 'catatan servis')
  }
})

test('rejects negative cost in partial update', () => {
  const result = updateServiceSchema.safeParse({
    cost: -1,
  })

  assert.equal(result.success, false)
})

test('accepts null notes in partial update to clear them', () => {
  const result = updateServiceSchema.safeParse({
    notes: null,
  })

  assert.equal(result.success, true)
  if (result.success) {
    assert.equal(result.data.notes, null)
  }
})

test('BUG: rejects empty string mileage instead of coercing it to zero', () => {
  const result = createServiceSchema.safeParse({
    ...validService,
    mileage: '',
  })

  assert.equal(result.success, false)
})

// P13-03 (#3): values beyond the DB columns answered 500 (or stored absurd costs)
test('P13-03: rejects serviceType over 191 and notes over 2000 characters', () => {
  assert.equal(createServiceSchema.safeParse({ ...validService, serviceType: 'a'.repeat(192) }).success, false)
  assert.equal(createServiceSchema.safeParse({ ...validService, notes: 'a'.repeat(2001) }).success, false)
  assert.equal(updateServiceSchema.safeParse({ notes: 'a'.repeat(2001) }).success, false)
  assert.equal(createServiceSchema.safeParse({ ...validService, notes: 'a'.repeat(2000) }).success, true)
})

test('P13-03: rejects mileage above INT and cost above 1e9', () => {
  assert.equal(createServiceSchema.safeParse({ ...validService, mileage: 2147483648 }).success, false)
  assert.equal(createServiceSchema.safeParse({ ...validService, cost: 1e308 }).success, false)
  assert.equal(updateServiceSchema.safeParse({ cost: 1e9 + 1 }).success, false)
  assert.equal(createServiceSchema.safeParse({ ...validService, cost: 1e9 }).success, true)
})

test('P13-03: rejects service dates before 1950 such as year 0001 or negative years', () => {
  assert.equal(createServiceSchema.safeParse({ ...validService, serviceDate: '0001-01-01' }).success, false)
  assert.equal(createServiceSchema.safeParse({ ...validService, serviceDate: '-000100-01-01' }).success, false)
  assert.equal(updateServiceSchema.safeParse({ serviceDate: '1949-12-31' }).success, false)
})

// P13-04 (#4): z.coerce silently turned null/false/0 into 1970-01-01 and null/'' into cost 0
test('P13-04: rejects null, false, 0, empty, true and array serviceDate on create and update', () => {
  for (const serviceDate of [null, false, 0, '', true, ['2026-01-01']]) {
    assert.equal(createServiceSchema.safeParse({ ...validService, serviceDate }).success, false, String(serviceDate))
    assert.equal(updateServiceSchema.safeParse({ serviceDate }).success, false, String(serviceDate))
  }
})

test('P13-04: rejects null, empty, boolean and array cost but keeps cost 0 valid', () => {
  for (const cost of [null, '', false, true, [5]]) {
    assert.equal(createServiceSchema.safeParse({ ...validService, cost }).success, false, String(cost))
    assert.equal(updateServiceSchema.safeParse({ cost }).success, false, String(cost))
  }
  assert.equal(createServiceSchema.safeParse({ ...validService, cost: 0 }).success, true)
  assert.equal(updateServiceSchema.safeParse({ cost: '0' }).success, true)
})
