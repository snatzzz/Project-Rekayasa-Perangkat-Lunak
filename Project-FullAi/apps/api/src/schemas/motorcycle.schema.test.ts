import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  createMotorcycleSchema,
  updateMotorcycleSchema,
} from './motorcycle.schema.js'

const validMotorcycle = {
  brand: 'Honda',
  model: 'Vario 160',
  year: 2023,
  currentMileage: 18500,
}

const currentYear = new Date().getFullYear()

test('accepts valid motorcycle data', () => {
  const result = createMotorcycleSchema.safeParse(validMotorcycle)

  assert.equal(result.success, true)
})

test('rejects an empty motorcycle brand', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    brand: '   ',
  })

  assert.equal(result.success, false)
})

test('rejects negative mileage', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    currentMileage: -1,
  })

  assert.equal(result.success, false)
})

test('rejects empty mileage instead of treating it as zero', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    currentMileage: '',
  })

  assert.equal(result.success, false)
})

test('rejects updates with no fields', () => {
  const result = updateMotorcycleSchema.safeParse({})

  assert.equal(result.success, false)
})

test('accepts a valid partial update', () => {
  const result = updateMotorcycleSchema.safeParse({
    currentMileage: 19000,
  })

  assert.equal(result.success, true)
})

test('rejects year below 1950', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    year: 1949,
  })

  assert.equal(result.success, false)
})

test('accepts year exactly at the 1950 minimum', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    year: 1950,
  })

  assert.equal(result.success, true)
})

test('accepts year of next calendar year (maximum allowed)', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    year: currentYear + 1,
  })

  assert.equal(result.success, true)
})

test('rejects year two calendar years ahead', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    year: currentYear + 2,
  })

  assert.equal(result.success, false)
})

test('rejects non-integer year', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    year: 2023.5,
  })

  assert.equal(result.success, false)
})

test('coerces numeric string year into a number', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    year: '2023',
  })

  assert.equal(result.success, true)
  if (result.success) {
    assert.equal(result.data.year, 2023)
  }
})

test('rejects empty string year', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    year: '',
  })

  assert.equal(result.success, false)
})

test('trims surrounding whitespace from brand and model', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    brand: '  Honda  ',
    model: ' Vario 160 ',
  })

  assert.equal(result.success, true)
  if (result.success) {
    assert.equal(result.data.brand, 'Honda')
    assert.equal(result.data.model, 'Vario 160')
  }
})

test('rejects create without brand', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    brand: undefined,
  })

  assert.equal(result.success, false)
})

test('accepts zero current mileage (lower boundary)', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    currentMileage: 0,
  })

  assert.equal(result.success, true)
})

test('rejects non-integer current mileage', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    currentMileage: 1500.5,
  })

  assert.equal(result.success, false)
})

test('rejects non-numeric string current mileage', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    currentMileage: 'abc',
  })

  assert.equal(result.success, false)
})

test('BUG: rejects null current mileage instead of coercing it to zero', () => {
  const result = createMotorcycleSchema.safeParse({
    ...validMotorcycle,
    currentMileage: null,
  })

  assert.equal(result.success, false)
})

test('rejects partial update with year below 1950', () => {
  const result = updateMotorcycleSchema.safeParse({
    year: 1949,
  })

  assert.equal(result.success, false)
})

// P13-03 (#3): values beyond the DB columns answered 500 instead of 400
test('P13-03: rejects brand/model longer than 191 characters', () => {
  const long = 'a'.repeat(192)
  assert.equal(createMotorcycleSchema.safeParse({ ...validMotorcycle, brand: long }).success, false)
  assert.equal(createMotorcycleSchema.safeParse({ ...validMotorcycle, model: long }).success, false)
  assert.equal(updateMotorcycleSchema.safeParse({ brand: long }).success, false)
  assert.equal(createMotorcycleSchema.safeParse({ ...validMotorcycle, brand: 'a'.repeat(191) }).success, true)
})

test('P13-03: rejects currentMileage above the INT column limit', () => {
  assert.equal(createMotorcycleSchema.safeParse({ ...validMotorcycle, currentMileage: 2147483648 }).success, false)
  assert.equal(updateMotorcycleSchema.safeParse({ currentMileage: 2147483648 }).success, false)
  assert.equal(updateMotorcycleSchema.safeParse({ currentMileage: 2147483647 }).success, true)
})

// P13-04 (#4): z.coerce turned [2020] into 2020
test('P13-04: rejects array, boolean, null and empty year on create and update', () => {
  for (const year of [[2020], true, null, '']) {
    assert.equal(createMotorcycleSchema.safeParse({ ...validMotorcycle, year }).success, false, String(year))
    assert.equal(updateMotorcycleSchema.safeParse({ year }).success, false, String(year))
  }
})
