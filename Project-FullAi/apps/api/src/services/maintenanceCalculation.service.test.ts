import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  calculateMaintenanceStatus,
  type RawMaintenanceSchedule,
} from './maintenanceCalculation.service.js'

const baseSchedule: RawMaintenanceSchedule = {
  id: 1,
  motorcycleId: 10,
  maintenanceType: 'Ganti Oli Mesin',
  intervalKm: 2000,
  intervalDays: 60,
  lastServiceMileage: 10000,
  lastServiceDate: new Date('2026-01-01T00:00:00.000Z'),
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
}

// Fixed reference date: 2026-01-20 (19 days elapsed since last service)
const refDate = new Date('2026-01-20T00:00:00.000Z')

test('calculates UPCOMING status when far from interval limit', () => {
  // Current mileage: 10500 km (next is 12000 km, remaining is 1500 km > 10% of 2000 => > 200)
  // Remaining days: 60 - 19 = 41 days > 7
  const result = calculateMaintenanceStatus(baseSchedule, 10500, refDate)

  assert.equal(result.status, 'UPCOMING')
  assert.equal(result.nextMileage, 12000)
  assert.equal(result.remainingKm, 1500)
  assert.equal(result.remainingDays, 41)
  assert.equal(result.progressPercent, 25)
})

test('calculates DUE SOON status when remaining km is within 10% of interval', () => {
  // Current mileage: 11850 km (remaining 150 km <= 200 km (10% of 2000))
  const result = calculateMaintenanceStatus(baseSchedule, 11850, refDate)

  assert.equal(result.status, 'DUE SOON')
  assert.equal(result.remainingKm, 150)
})

test('calculates DUE SOON status when remaining days is within 7 days', () => {
  // Reference date: 2026-02-25 (55 days elapsed, remaining 5 days <= 7 days)
  const lateRefDate = new Date('2026-02-25T00:00:00.000Z')
  const result = calculateMaintenanceStatus(baseSchedule, 10500, lateRefDate)

  assert.equal(result.status, 'DUE SOON')
  assert.equal(result.remainingDays, 5)
})

test('calculates DUE status when remaining km is within 5% of interval', () => {
  // Current mileage: 11950 km (remaining 50 km <= 100 km (5% of 2000))
  const result = calculateMaintenanceStatus(baseSchedule, 11950, refDate)

  assert.equal(result.status, 'DUE')
  assert.equal(result.remainingKm, 50)
})

test('calculates DUE status when remaining days is within 3 days', () => {
  // Reference date: 2026-02-28 (58 days elapsed, remaining 2 days <= 3 days)
  const lateRefDate = new Date('2026-02-28T00:00:00.000Z')
  const result = calculateMaintenanceStatus(baseSchedule, 10500, lateRefDate)

  assert.equal(result.status, 'DUE')
  assert.equal(result.remainingDays, 2)
})

test('calculates OVERDUE status when current mileage reaches or exceeds nextMileage', () => {
  // Current mileage: 12000 km (remaining 0 km)
  const resultZero = calculateMaintenanceStatus(baseSchedule, 12000, refDate)
  assert.equal(resultZero.status, 'OVERDUE')
  assert.equal(resultZero.remainingKm, 0)
  assert.equal(resultZero.progressPercent, 100)

  // Current mileage: 12500 km (remaining -500 km)
  const resultExceeded = calculateMaintenanceStatus(baseSchedule, 12500, refDate)
  assert.equal(resultExceeded.status, 'OVERDUE')
  assert.equal(resultExceeded.remainingKm, -500)
  assert.equal(resultExceeded.progressPercent, 100)
})

test('calculates OVERDUE status when remaining days is zero or negative', () => {
  // Reference date: 2026-03-05 (63 days elapsed, remaining -3 days)
  const overdueDate = new Date('2026-03-05T00:00:00.000Z')
  const result = calculateMaintenanceStatus(baseSchedule, 10500, overdueDate)

  assert.equal(result.status, 'OVERDUE')
  assert.ok(result.remainingDays <= 0)
})

const DAY_MS = 24 * 60 * 60 * 1000
// nextDate for baseSchedule = 2026-01-01 + 60 days = 2026-03-02T00:00:00.000Z
const baseNextDate = new Date('2026-03-02T00:00:00.000Z')

function daysBeforeNextDate(days: number): Date {
  return new Date(baseNextDate.getTime() - days * DAY_MS)
}

test('returns DUE SOON when remaining km is exactly 10% of interval', () => {
  const result = calculateMaintenanceStatus(baseSchedule, 11800, refDate)

  assert.equal(result.remainingKm, 200)
  assert.equal(result.status, 'DUE SOON')
})

test('returns UPCOMING when remaining km is 1 km above the 10% threshold', () => {
  const result = calculateMaintenanceStatus(baseSchedule, 11799, refDate)

  assert.equal(result.remainingKm, 201)
  assert.equal(result.status, 'UPCOMING')
})

test('returns DUE when remaining km is exactly 5% of interval', () => {
  const result = calculateMaintenanceStatus(baseSchedule, 11900, refDate)

  assert.equal(result.remainingKm, 100)
  assert.equal(result.status, 'DUE')
})

test('returns DUE SOON when remaining km is 1 km above the 5% threshold', () => {
  const result = calculateMaintenanceStatus(baseSchedule, 11899, refDate)

  assert.equal(result.remainingKm, 101)
  assert.equal(result.status, 'DUE SOON')
})

test('returns DUE SOON when remaining days is exactly 7', () => {
  const result = calculateMaintenanceStatus(baseSchedule, 10500, daysBeforeNextDate(7))

  assert.equal(result.remainingDays, 7)
  assert.equal(result.status, 'DUE SOON')
})

test('returns UPCOMING when remaining days is 8', () => {
  const result = calculateMaintenanceStatus(baseSchedule, 10500, daysBeforeNextDate(8))

  assert.equal(result.remainingDays, 8)
  assert.equal(result.status, 'UPCOMING')
})

test('returns DUE when remaining days is exactly 3', () => {
  const result = calculateMaintenanceStatus(baseSchedule, 10500, daysBeforeNextDate(3))

  assert.equal(result.remainingDays, 3)
  assert.equal(result.status, 'DUE')
})

test('returns DUE SOON when remaining days is 4', () => {
  const result = calculateMaintenanceStatus(baseSchedule, 10500, daysBeforeNextDate(4))

  assert.equal(result.remainingDays, 4)
  assert.equal(result.status, 'DUE SOON')
})

test('returns OVERDUE when reference date is exactly the next service date', () => {
  const result = calculateMaintenanceStatus(baseSchedule, 10500, baseNextDate)

  assert.equal(result.remainingDays, 0)
  assert.equal(result.status, 'OVERDUE')
})

test('rounds a partial remaining day up so 1 ms before next date is still 1 day (DUE)', () => {
  const almostDue = new Date(baseNextDate.getTime() - 1)
  const result = calculateMaintenanceStatus(baseSchedule, 10500, almostDue)

  assert.equal(result.remainingDays, 1)
  assert.equal(result.status, 'DUE')
})

test('uses the most severe status when km and date fall into different bands', () => {
  // km: 150 remaining => DUE SOON band; date: 2 days remaining => DUE band
  const result = calculateMaintenanceStatus(baseSchedule, 11850, daysBeforeNextDate(2))

  assert.equal(result.status, 'DUE')
})

test('applies a minimum 1 km DUE threshold when 5% of a tiny interval rounds to zero', () => {
  const tinySchedule: RawMaintenanceSchedule = { ...baseSchedule, intervalKm: 5, lastServiceMileage: 100 }
  // 5% of 5 = 0.25 => rounds to 0, clamped to 1 km
  const result = calculateMaintenanceStatus(tinySchedule, 104, refDate)

  assert.equal(result.remainingKm, 1)
  assert.equal(result.status, 'DUE')
})

test('computes nextDate as lastServiceDate plus intervalDays in ISO format', () => {
  const result = calculateMaintenanceStatus(baseSchedule, 10500, refDate)

  assert.equal(result.nextDate, '2026-03-02T00:00:00.000Z')
})

test('clamps progressPercent to 0 when current mileage is below last service mileage', () => {
  const result = calculateMaintenanceStatus(baseSchedule, 9000, refDate)

  assert.equal(result.progressPercent, 0)
  assert.equal(result.remainingKm, 3000)
  assert.equal(result.status, 'UPCOMING')
})

test('defaults the reference date to the current time when not provided', () => {
  const tenDaysAgo = new Date(Date.now() - 10 * DAY_MS)
  const recentSchedule: RawMaintenanceSchedule = { ...baseSchedule, lastServiceDate: tenDaysAgo }

  const result = calculateMaintenanceStatus(recentSchedule, 10500)

  // 60-day interval, 10 days elapsed => 50 days remaining (partial day rounds up)
  assert.equal(result.remainingDays, 50)
  assert.equal(result.status, 'UPCOMING')
})

// P13-02 (#2): rows saved before the schema limit existed must not break every read with a RangeError
test('P13-02: a huge intervalDays does not throw and yields a valid nextDate', () => {
  const result = calculateMaintenanceStatus({ ...baseSchedule, intervalDays: 2147483647 }, 10500, refDate)

  assert.ok(!Number.isNaN(Date.parse(result.nextDate)))
  assert.ok(Number.isFinite(result.remainingDays))
  assert.equal(result.status, 'UPCOMING')
})

test('P13-02: an invalid lastServiceDate does not throw and is treated as due', () => {
  const result = calculateMaintenanceStatus(
    { ...baseSchedule, lastServiceDate: new Date('invalid') },
    10500,
    refDate
  )

  assert.ok(!Number.isNaN(Date.parse(result.nextDate)))
  assert.equal(result.status, 'OVERDUE')
})
