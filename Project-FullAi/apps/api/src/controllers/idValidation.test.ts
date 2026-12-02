import { invoke, makeMotorcycle, makeSchedule, restorePrisma, stubPrisma } from '../tests/helpers/testHelpers.js'
import assert from 'node:assert/strict'
import { afterEach, describe, test } from 'node:test'

import { parseId } from '../utils/parseId.js'
import { getDashboardData } from './dashboard.controller.js'
import { getMotorcycleHealthScore } from './healthScore.controller.js'
import {
  createMaintenanceSchedule,
  deleteMaintenanceSchedule,
  getMaintenanceSchedules,
  updateMaintenanceSchedule,
} from './maintenance.controller.js'
import { addMileageRecord, getMileageRecords } from './mileage.controller.js'
import { deleteMotorcycle, getMotorcycleById, updateMotorcycle } from './motorcycle.controller.js'
import { getMotorcycleRecommendation } from './recommendation.controller.js'
import { createService, deleteService, getServices, updateService } from './service.controller.js'

afterEach(() => restorePrisma())

// P13-03 (#3): parseInt('1abc') === 1, so DELETE /motorcycles/1abc deleted motorcycle 1, and
// ids beyond the INT column (99999999999) reached the database and answered 500.
const handlers = {
  getMotorcycleById,
  updateMotorcycle,
  deleteMotorcycle,
  getServices,
  createService,
  updateService,
  deleteService,
  getMileageRecords,
  addMileageRecord,
  getMaintenanceSchedules,
  createMaintenanceSchedule,
  updateMaintenanceSchedule,
  deleteMaintenanceSchedule,
  getDashboardData,
  getMotorcycleHealthScore,
  getMotorcycleRecommendation,
}

describe('P13-03: every :id handler rejects a malformed or out-of-range id', () => {
  for (const [name, handler] of Object.entries(handlers)) {
    test(`${name} answers 400 without touching the database`, async () => {
      const lookups = [
        stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle()),
        stubPrisma('serviceHistory', 'findUnique', async () => ({ id: 1, motorcycleId: 1, motorcycle: makeMotorcycle() })),
        stubPrisma('maintenanceSchedule', 'findUnique', async () => ({ ...makeSchedule(), motorcycle: makeMotorcycle() })),
      ]

      for (const badId of ['1abc', '1e3', '99999999999', '0', '-1', ' 1']) {
        const { res, next } = await invoke(handler, { params: { id: badId }, body: {} })

        assert.equal(res.statusCode, 400, `id "${badId}"`)
        assert.match(res.body?.message, /ID .* tidak valid/)
        assert.equal(next.mock.callCount(), 0, `id "${badId}"`)
      }
      for (const lookup of lookups) assert.equal(lookup.mock.callCount(), 0)
    })
  }
})

test('P13-03: parseId accepts plain ids up to the INT limit only', () => {
  assert.equal(parseId('1'), 1)
  assert.equal(parseId('2147483647'), 2147483647)
  assert.equal(parseId('2147483648'), null)
  assert.equal(parseId(undefined), null)
})
