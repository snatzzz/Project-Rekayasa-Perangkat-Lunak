import { daysAgo, daysAhead, invoke, makeMotorcycle, makeSchedule, restorePrisma, stubPrisma } from '../tests/helpers/testHelpers.js'
import assert from 'node:assert/strict'
import { afterEach, describe, test } from 'node:test'
import { ZodError } from 'zod'

import {
  createMaintenanceSchedule,
  deleteMaintenanceSchedule,
  getMaintenanceSchedules,
  updateMaintenanceSchedule,
} from './maintenance.controller.js'

afterEach(() => restorePrisma())

function validScheduleBody(overrides: Record<string, unknown> = {}) {
  return {
    maintenanceType: 'Ganti Oli',
    intervalKm: 2000,
    intervalDays: 60,
    lastServiceMileage: 9000,
    lastServiceDate: daysAgo(5).toISOString(),
    ...overrides,
  }
}

describe('getMaintenanceSchedules', () => {
  test('rejects a non-numeric motorcycle id with 400 without querying the database', async () => {
    const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

    const { res } = await invoke(getMaintenanceSchedules, { params: { id: 'abc' } })

    assert.equal(res.statusCode, 400)
    assert.equal(findUnique.mock.callCount(), 0)
  })

  test('responds 404 and skips the schedule query when the motorcycle does not exist', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => null)
    const findMany = stubPrisma('maintenanceSchedule', 'findMany', async () => [])

    const { res } = await invoke(getMaintenanceSchedules, { params: { id: '1' } })

    assert.equal(res.statusCode, 404)
    assert.equal(findMany.mock.callCount(), 0)
  })

  test('queries the motorcycle schedules oldest first with id as tie-breaker', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 4 }))
    const findMany = stubPrisma('maintenanceSchedule', 'findMany', async () => [])

    await invoke(getMaintenanceSchedules, { params: { id: '4' } })

    assert.deepEqual(findMany.mock.calls[0].arguments[0], {
      where: { motorcycleId: 4 },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    })
  })

  test('returns each schedule with its real-time status computed from the current mileage', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    stubPrisma('maintenanceSchedule', 'findMany', async () => [
      makeSchedule({ id: 1, lastServiceMileage: 5000, intervalKm: 2000 }),
      makeSchedule({ id: 2, lastServiceMileage: 9000, intervalKm: 5000 }),
    ])

    const { res } = await invoke(getMaintenanceSchedules, { params: { id: '1' } })

    assert.equal(res.statusCode, 200)
    assert.equal(res.body.data.currentMileage, 10000)
    const [overdue, upcoming] = res.body.data.schedules
    assert.equal(overdue.status, 'OVERDUE')
    assert.equal(overdue.nextMileage, 7000)
    assert.equal(overdue.remainingKm, -3000)
    assert.equal(upcoming.status, 'UPCOMING')
    assert.equal(upcoming.remainingKm, 4000)
  })

  test('forwards a database error to next', async () => {
    const dbError = new Error('db down')
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())
    stubPrisma('maintenanceSchedule', 'findMany', async () => {
      throw dbError
    })

    const { next } = await invoke(getMaintenanceSchedules, { params: { id: '1' } })

    assert.equal(next.mock.calls[0].arguments[0], dbError)
  })
})

describe('createMaintenanceSchedule', () => {
  test('rejects id 0 with 400 without querying the database', async () => {
    const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

    const { res } = await invoke(createMaintenanceSchedule, { params: { id: '0' }, body: validScheduleBody() })

    assert.equal(res.statusCode, 400)
    assert.equal(findUnique.mock.callCount(), 0)
  })

  test('forwards a ZodError for intervalKm 0 without querying the database', async () => {
    const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

    const { next } = await invoke(createMaintenanceSchedule, {
      params: { id: '1' },
      body: validScheduleBody({ intervalKm: 0 }),
    })

    assert.ok(next.mock.calls[0].arguments[0] instanceof ZodError)
    assert.equal(findUnique.mock.callCount(), 0)
  })

  test('responds 404 and creates nothing when the motorcycle does not exist', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => null)
    const create = stubPrisma('maintenanceSchedule', 'create', async () => makeSchedule())

    const { res } = await invoke(createMaintenanceSchedule, { params: { id: '1' }, body: validScheduleBody() })

    assert.equal(res.statusCode, 404)
    assert.equal(create.mock.callCount(), 0)
  })

  test('rejects a lastServiceDate in the future with 400', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())
    const create = stubPrisma('maintenanceSchedule', 'create', async () => makeSchedule())

    const { res } = await invoke(createMaintenanceSchedule, {
      params: { id: '1' },
      body: validScheduleBody({ lastServiceDate: daysAhead(2).toISOString() }),
    })

    assert.equal(res.statusCode, 400)
    assert.equal(res.body.message, 'Tanggal servis terakhir tidak boleh di masa depan')
    assert.equal(create.mock.callCount(), 0)
  })

  test('rejects a lastServiceMileage above the motorcycle current mileage with 400', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    const create = stubPrisma('maintenanceSchedule', 'create', async () => makeSchedule())

    const { res } = await invoke(createMaintenanceSchedule, {
      params: { id: '1' },
      body: validScheduleBody({ lastServiceMileage: 10001 }),
    })

    assert.equal(res.statusCode, 400)
    assert.match(res.body.message, /tidak boleh melebihi/)
    assert.equal(create.mock.callCount(), 0)
  })

  test('creates the schedule from validated data and responds 201 with its computed status', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 2, currentMileage: 10000 }))
    const lastServiceDate = daysAgo(5)
    const create = stubPrisma('maintenanceSchedule', 'create', async (args: any) => ({
      id: 30,
      createdAt: new Date(),
      ...args.data,
    }))

    const { res } = await invoke(createMaintenanceSchedule, {
      params: { id: '2' },
      body: validScheduleBody({
        maintenanceType: '  Ganti Oli ',
        intervalKm: '2150',
        lastServiceMileage: 8000,
        lastServiceDate: lastServiceDate.toISOString(),
      }),
    })

    assert.deepEqual(create.mock.calls[0].arguments[0], {
      data: {
        motorcycleId: 2,
        maintenanceType: 'Ganti Oli',
        intervalKm: 2150,
        intervalDays: 60,
        lastServiceMileage: 8000,
        lastServiceDate,
      },
    })
    assert.equal(res.statusCode, 201)
    assert.equal(res.body.data.id, 30)
    assert.equal(res.body.data.remainingKm, 150)
    assert.equal(res.body.data.status, 'DUE SOON')
  })
})

describe('updateMaintenanceSchedule', () => {
  test('forwards a ZodError for a negative intervalDays without querying the database', async () => {
    const findUnique = stubPrisma('maintenanceSchedule', 'findUnique', async () => makeSchedule())

    const { next } = await invoke(updateMaintenanceSchedule, { params: { id: '1' }, body: { intervalDays: -1 } })

    assert.ok(next.mock.calls[0].arguments[0] instanceof ZodError)
    assert.equal(findUnique.mock.callCount(), 0)
  })

  test('responds 404 and updates nothing when the schedule does not exist', async () => {
    stubPrisma('maintenanceSchedule', 'findUnique', async () => null)
    const update = stubPrisma('maintenanceSchedule', 'update', async () => makeSchedule())

    const { res } = await invoke(updateMaintenanceSchedule, { params: { id: '1' }, body: { intervalKm: 3000 } })

    assert.equal(res.statusCode, 404)
    assert.deepEqual(res.body, { success: false, message: 'Jadwal maintenance tidak ditemukan', error: null })
    assert.equal(update.mock.callCount(), 0)
  })

  test('rejects a lastServiceDate in the future with 400', async () => {
    stubPrisma('maintenanceSchedule', 'findUnique', async () => ({ ...makeSchedule(), motorcycle: makeMotorcycle() }))
    const update = stubPrisma('maintenanceSchedule', 'update', async () => makeSchedule())

    const { res } = await invoke(updateMaintenanceSchedule, {
      params: { id: '1' },
      body: { lastServiceDate: daysAhead(4).toISOString() },
    })

    assert.equal(res.statusCode, 400)
    assert.equal(update.mock.callCount(), 0)
  })

  test('rejects a lastServiceMileage above the motorcycle current mileage with 400', async () => {
    stubPrisma('maintenanceSchedule', 'findUnique', async () => ({
      ...makeSchedule(),
      motorcycle: makeMotorcycle({ currentMileage: 10000 }),
    }))
    const update = stubPrisma('maintenanceSchedule', 'update', async () => makeSchedule())

    const { res } = await invoke(updateMaintenanceSchedule, {
      params: { id: '1' },
      body: { lastServiceMileage: 15000 },
    })

    assert.equal(res.statusCode, 400)
    assert.match(res.body.message, /tidak boleh melebihi/)
    assert.equal(update.mock.callCount(), 0)
  })

  test('updates only the provided fields and returns the status against the motorcycle mileage', async () => {
    stubPrisma('maintenanceSchedule', 'findUnique', async () => ({
      ...makeSchedule({ id: 6 }),
      motorcycle: makeMotorcycle({ currentMileage: 10000 }),
    }))
    const update = stubPrisma('maintenanceSchedule', 'update', async () =>
      makeSchedule({ id: 6, lastServiceMileage: 9000, intervalKm: 1000 })
    )

    const { res } = await invoke(updateMaintenanceSchedule, { params: { id: '6' }, body: { intervalKm: '1000' } })

    assert.deepEqual(update.mock.calls[0].arguments[0], { where: { id: 6 }, data: { intervalKm: 1000 } })
    assert.equal(res.statusCode, 200)
    assert.equal(res.body.data.remainingKm, 0)
    assert.equal(res.body.data.status, 'OVERDUE')
  })
})

describe('deleteMaintenanceSchedule', () => {
  test('responds 404 and deletes nothing when the schedule does not exist', async () => {
    stubPrisma('maintenanceSchedule', 'findUnique', async () => null)
    const del = stubPrisma('maintenanceSchedule', 'delete', async () => makeSchedule())

    const { res } = await invoke(deleteMaintenanceSchedule, { params: { id: '3' } })

    assert.equal(res.statusCode, 404)
    assert.equal(del.mock.callCount(), 0)
  })

  test('deletes the schedule by id and responds with that id', async () => {
    stubPrisma('maintenanceSchedule', 'findUnique', async () => makeSchedule({ id: 3 }))
    const del = stubPrisma('maintenanceSchedule', 'delete', async () => makeSchedule({ id: 3 }))

    const { res } = await invoke(deleteMaintenanceSchedule, { params: { id: '3' } })

    assert.deepEqual(del.mock.calls[0].arguments[0], { where: { id: 3 } })
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.body, { success: true, message: 'Jadwal maintenance berhasil dihapus', data: { id: 3 } })
  })
})
