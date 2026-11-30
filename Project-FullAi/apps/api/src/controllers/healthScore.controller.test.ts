import { invoke, makeMotorcycle, makeSchedule, restorePrisma, stubPrisma } from '../tests/helpers/testHelpers.js'
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'

import { getMotorcycleHealthScore } from './healthScore.controller.js'

afterEach(() => restorePrisma())

test('rejects a non-numeric motorcycle id with 400 without querying the database', async () => {
  const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

  const { res } = await invoke(getMotorcycleHealthScore, { params: { id: 'abc' } })

  assert.equal(res.statusCode, 400)
  assert.equal(findUnique.mock.callCount(), 0)
})

test('responds 404 and skips the schedule query when the motorcycle does not exist', async () => {
  stubPrisma('motorcycle', 'findUnique', async () => null)
  const findMany = stubPrisma('maintenanceSchedule', 'findMany', async () => [])

  const { res } = await invoke(getMotorcycleHealthScore, { params: { id: '1' } })

  assert.equal(res.statusCode, 404)
  assert.equal(findMany.mock.callCount(), 0)
})

test('queries the motorcycle schedules oldest first with id as tie-breaker', async () => {
  stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 5 }))
  const findMany = stubPrisma('maintenanceSchedule', 'findMany', async () => [])

  await invoke(getMotorcycleHealthScore, { params: { id: '5' } })

  assert.deepEqual(findMany.mock.calls[0].arguments[0], {
    where: { motorcycleId: 5 },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  })
})

test('reports INSUFFICIENT_DATA with a null score alongside the motorcycle identity when there are no schedules', async () => {
  stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 5, currentMileage: 4200 }))
  stubPrisma('maintenanceSchedule', 'findMany', async () => [])

  const { res } = await invoke(getMotorcycleHealthScore, { params: { id: '5' } })

  assert.equal(res.statusCode, 200)
  const { healthScore, ...identity } = res.body.data
  assert.deepEqual(identity, { motorcycleId: 5, brand: 'Honda', model: 'Beat', currentMileage: 4200 })
  assert.equal(healthScore.score, null)
  assert.equal(healthScore.status, 'INSUFFICIENT_DATA')
})

test('scores the schedules from their computed statuses (one overdue, one upcoming -> 75 FAIR)', async () => {
  stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
  stubPrisma('maintenanceSchedule', 'findMany', async () => [
    makeSchedule({ id: 1, maintenanceType: 'Ganti Oli', lastServiceMileage: 5000, intervalKm: 2000 }),
    makeSchedule({ id: 2, maintenanceType: 'Servis CVT', lastServiceMileage: 9000, intervalKm: 5000 }),
  ])

  const { res } = await invoke(getMotorcycleHealthScore, { params: { id: '1' } })

  const { healthScore } = res.body.data
  assert.equal(healthScore.score, 75)
  assert.equal(healthScore.status, 'FAIR')
  assert.equal(healthScore.details.overdueCount, 1)
  assert.equal(healthScore.details.upcomingCount, 1)
})

test('forwards a database error to next', async () => {
  const dbError = new Error('db down')
  stubPrisma('motorcycle', 'findUnique', async () => {
    throw dbError
  })

  const { res, next } = await invoke(getMotorcycleHealthScore, { params: { id: '1' } })

  assert.equal(next.mock.calls[0].arguments[0], dbError)
  assert.equal(res.statusCode, undefined)
})
