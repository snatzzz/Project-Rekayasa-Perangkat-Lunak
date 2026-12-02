import { daysAgo, daysAhead, invoke, makeMotorcycle, makeSchedule, restorePrisma, stubPrisma, stubTransaction } from '../tests/helpers/testHelpers.js'
import assert from 'node:assert/strict'
import { afterEach, describe, test } from 'node:test'
import { ZodError } from 'zod'

import { createService, deleteService, getServices, updateService } from './service.controller.js'

afterEach(() => restorePrisma())

function makeService(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    motorcycleId: 1,
    serviceType: 'Ganti Oli',
    serviceDate: daysAgo(10),
    mileage: 9000,
    cost: 75000,
    notes: null,
    createdAt: daysAgo(10),
    ...overrides,
  }
}

function validServiceBody(overrides: Record<string, unknown> = {}) {
  return {
    serviceType: 'Ganti Oli',
    serviceDate: daysAgo(1).toISOString(),
    mileage: 10000,
    cost: 75000,
    ...overrides,
  }
}

describe('getServices', () => {
  test('rejects id 0 with 400 without querying the database', async () => {
    const findMany = stubPrisma('serviceHistory', 'findMany', async () => [])

    const { res } = await invoke(getServices, { params: { id: '0' } })

    assert.equal(res.statusCode, 400)
    assert.equal(findMany.mock.callCount(), 0)
  })

  test('responds 200 with services filtered by motorcycle, newest service date first', async () => {
    const services = [makeService({ id: 2 }), makeService({ id: 1 })]
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 3 }))
    const findMany = stubPrisma('serviceHistory', 'findMany', async () => services)

    const { res } = await invoke(getServices, { params: { id: '3' } })

    assert.deepEqual(findMany.mock.calls[0].arguments[0], {
      where: { motorcycleId: 3 },
      orderBy: [{ serviceDate: 'desc' }, { id: 'desc' }],
    })
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.body, { success: true, message: 'Riwayat servis berhasil diambil', data: services })
  })

  test('forwards a database error to next', async () => {
    const dbError = new Error('db down')
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())
    stubPrisma('serviceHistory', 'findMany', async () => {
      throw dbError
    })

    const { next } = await invoke(getServices, { params: { id: '1' } })

    assert.equal(next.mock.calls[0].arguments[0], dbError)
  })

  test(
    'responds 404 when the motorcycle does not exist',
    async () => {
      stubPrisma('motorcycle', 'findUnique', async () => null)
      stubPrisma('serviceHistory', 'findMany', async () => [])

      const { res } = await invoke(getServices, { params: { id: '999' } })

      assert.equal(res.statusCode, 404)
    }
  )
})

describe('createService', () => {
  test('rejects a non-numeric motorcycle id with 400 without querying the database', async () => {
    const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

    const { res } = await invoke(createService, { params: { id: 'abc' }, body: validServiceBody() })

    assert.equal(res.statusCode, 400)
    assert.equal(findUnique.mock.callCount(), 0)
  })

  test('forwards a ZodError when serviceType is missing without querying the database', async () => {
    const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

    const { next } = await invoke(createService, {
      params: { id: '1' },
      body: validServiceBody({ serviceType: undefined }),
    })

    assert.ok(next.mock.calls[0].arguments[0] instanceof ZodError)
    assert.equal(findUnique.mock.callCount(), 0)
  })

  test('responds 404 and creates nothing when the motorcycle does not exist', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => null)
    const create = stubPrisma('serviceHistory', 'create', async () => makeService())

    const { res } = await invoke(createService, { params: { id: '1' }, body: validServiceBody() })

    assert.equal(res.statusCode, 404)
    assert.equal(create.mock.callCount(), 0)
  })

  test('rejects a service date in the future with 400', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())
    const create = stubPrisma('serviceHistory', 'create', async () => makeService())

    const { res } = await invoke(createService, {
      params: { id: '1' },
      body: validServiceBody({ serviceDate: daysAhead(3).toISOString() }),
    })

    assert.equal(res.statusCode, 400)
    assert.equal(res.body.message, 'Tanggal servis tidak boleh di masa depan')
    assert.equal(create.mock.callCount(), 0)
  })

  test('rejects a service mileage lower than the motorcycle current mileage with 400', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    const create = stubPrisma('serviceHistory', 'create', async () => makeService())

    const { res } = await invoke(createService, { params: { id: '1' }, body: validServiceBody({ mileage: 8000 }) })

    assert.equal(res.statusCode, 400)
    assert.match(res.body.message, /tidak boleh lebih rendah/)
    assert.equal(create.mock.callCount(), 0)
  })

  test('raises motorcycle currentMileage and records mileage at the service date when service km is higher', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 2, currentMileage: 10000 }))
    stubPrisma('serviceHistory', 'create', async () => makeService())
    const updateMotorcycle = stubPrisma('motorcycle', 'update', async () => makeMotorcycle())
    const createRecord = stubPrisma('mileageRecord', 'create', async () => ({}))
    stubPrisma('maintenanceSchedule', 'findMany', async () => [])
    stubTransaction()
    const serviceDate = daysAgo(2)

    await invoke(createService, {
      params: { id: '2' },
      body: validServiceBody({ mileage: 12000, serviceDate: serviceDate.toISOString() }),
    })

    assert.deepEqual(updateMotorcycle.mock.calls[0].arguments[0], {
      where: { id: 2 },
      data: { currentMileage: 12000 },
    })
    assert.deepEqual(createRecord.mock.calls[0].arguments[0], {
      data: { motorcycleId: 2, mileage: 12000, recordedAt: serviceDate },
    })
  })

  test('leaves motorcycle mileage untouched when service km equals the current mileage', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    stubPrisma('serviceHistory', 'create', async () => makeService())
    const updateMotorcycle = stubPrisma('motorcycle', 'update', async () => makeMotorcycle())
    const createRecord = stubPrisma('mileageRecord', 'create', async () => ({}))
    stubPrisma('maintenanceSchedule', 'findMany', async () => [])
    stubTransaction()

    const { res } = await invoke(createService, { params: { id: '1' }, body: validServiceBody({ mileage: 10000 }) })

    assert.equal(res.statusCode, 201)
    assert.equal(updateMotorcycle.mock.callCount(), 0)
    assert.equal(createRecord.mock.callCount(), 0)
  })

  test('does not roll a schedule back when the backdated service is older than the schedule last service date', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    stubPrisma('serviceHistory', 'create', async () => makeService())
    stubPrisma('maintenanceSchedule', 'findMany', async () => [
      makeSchedule({ lastServiceMileage: 9500, lastServiceDate: daysAgo(2) }),
    ])
    const updateSchedule = stubPrisma('maintenanceSchedule', 'update', async () => makeSchedule())
    stubTransaction()

    const { res } = await invoke(createService, {
      params: { id: '1' },
      body: validServiceBody({ serviceDate: daysAgo(40).toISOString(), mileage: 10000 }),
    })

    assert.equal(res.statusCode, 201)
    assert.equal(updateSchedule.mock.callCount(), 0)
    assert.equal(res.body.data.syncedSchedule, null)
  })

  test('does not sync a schedule when service mileage is lower than the schedule last service mileage', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    stubPrisma('serviceHistory', 'create', async () => makeService())
    stubPrisma('maintenanceSchedule', 'findMany', async () => [
      makeSchedule({ lastServiceMileage: 10500, lastServiceDate: daysAgo(60) }),
    ])
    const updateSchedule = stubPrisma('maintenanceSchedule', 'update', async () => makeSchedule())
    stubTransaction()

    await invoke(createService, { params: { id: '1' }, body: validServiceBody({ mileage: 10000 }) })

    assert.equal(updateSchedule.mock.callCount(), 0)
  })

  test('does not let a one-letter service type reset an unrelated schedule', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    stubPrisma('serviceHistory', 'create', async () => makeService({ serviceType: 'a' }))
    stubPrisma('maintenanceSchedule', 'findMany', async () => [makeSchedule({ maintenanceType: 'Ganti Oli' })])
    const updateSchedule = stubPrisma('maintenanceSchedule', 'update', async () => makeSchedule())
    stubTransaction()

    const { res } = await invoke(createService, { params: { id: '1' }, body: validServiceBody({ serviceType: 'a' }) })

    assert.equal(res.statusCode, 201)
    assert.equal(updateSchedule.mock.callCount(), 0)
  })

  test('does not match a schedule that merely shares a substring with the service type', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    stubPrisma('serviceHistory', 'create', async () => makeService({ serviceType: 'Ganti Oli' }))
    stubPrisma('maintenanceSchedule', 'findMany', async () => [makeSchedule({ maintenanceType: 'Gan' })])
    const updateSchedule = stubPrisma('maintenanceSchedule', 'update', async () => makeSchedule())
    stubTransaction()

    await invoke(createService, { params: { id: '1' }, body: validServiceBody() })

    assert.equal(updateSchedule.mock.callCount(), 0)
  })

  test('syncs only the first schedule whose type matches case-insensitively', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    const service = makeService({ serviceType: 'Ganti Oli Mesin' })
    stubPrisma('serviceHistory', 'create', async () => service)
    stubPrisma('maintenanceSchedule', 'findMany', async () => [
      makeSchedule({ id: 1, maintenanceType: 'Servis CVT', lastServiceDate: daysAgo(5) }),
      makeSchedule({ id: 2, maintenanceType: 'ganti oli', lastServiceDate: daysAgo(5) }),
      makeSchedule({ id: 3, maintenanceType: 'Oli', lastServiceDate: daysAgo(5) }),
    ])
    const synced = makeSchedule({ id: 2, maintenanceType: 'ganti oli' })
    const updateSchedule = stubPrisma('maintenanceSchedule', 'update', async () => synced)
    stubTransaction()
    const serviceDate = daysAgo(1)

    const { res } = await invoke(createService, {
      params: { id: '1' },
      body: validServiceBody({ serviceType: 'Ganti Oli Mesin', serviceDate: serviceDate.toISOString() }),
    })

    assert.equal(updateSchedule.mock.callCount(), 1)
    assert.deepEqual(updateSchedule.mock.calls[0].arguments[0], {
      where: { id: 2 },
      data: { lastServiceMileage: 10000, lastServiceDate: serviceDate },
    })
    assert.equal(res.statusCode, 201)
    assert.equal(res.body.message, 'Riwayat servis berhasil dicatat dan jadwal "ganti oli" telah diperbarui')
    assert.deepEqual(res.body.data, { service, syncedSchedule: synced })
  })

  test('responds with syncedSchedule null when no schedule type matches', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    const service = makeService({ serviceType: 'Ganti Ban' })
    stubPrisma('serviceHistory', 'create', async () => service)
    stubPrisma('maintenanceSchedule', 'findMany', async () => [makeSchedule({ maintenanceType: 'Servis CVT' })])
    const updateSchedule = stubPrisma('maintenanceSchedule', 'update', async () => makeSchedule())
    stubTransaction()

    const { res } = await invoke(createService, {
      params: { id: '1' },
      body: validServiceBody({ serviceType: 'Ganti Ban' }),
    })

    assert.equal(updateSchedule.mock.callCount(), 0)
    assert.equal(res.body.message, 'Riwayat servis berhasil dicatat')
    assert.deepEqual(res.body.data, { service, syncedSchedule: null })
  })

  // P13-09 (#9): service, km and mileage record were written one by one, so a failure left half a write
  test('P13-09: writes the service, motorcycle km and mileage record in one transaction', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 2, currentMileage: 10000 }))
    stubPrisma('serviceHistory', 'create', async () => makeService())
    stubPrisma('motorcycle', 'update', async () => makeMotorcycle())
    const dbError = new Error('insert failed')
    stubPrisma('mileageRecord', 'create', async () => {
      throw dbError
    })
    const findSchedules = stubPrisma('maintenanceSchedule', 'findMany', async () => [])
    const transaction = stubTransaction()

    const { next } = await invoke(createService, { params: { id: '2' }, body: validServiceBody({ mileage: 12000 }) })

    assert.equal(transaction.mock.callCount(), 1)
    assert.equal((transaction.mock.calls[0].arguments[0] as unknown[]).length, 3)
    assert.equal(next.mock.calls[0].arguments[0], dbError)
    assert.equal(findSchedules.mock.callCount(), 1) // read before the transaction, nothing written after the failure
  })

  test('P13-09: resets the matching schedule inside the same transaction as the service', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    stubPrisma('serviceHistory', 'create', async () => makeService())
    stubPrisma('maintenanceSchedule', 'findMany', async () => [
      makeSchedule({ maintenanceType: 'Ganti Oli', lastServiceMileage: 9000, lastServiceDate: daysAgo(60) }),
    ])
    stubPrisma('maintenanceSchedule', 'update', async () => makeSchedule({ maintenanceType: 'Ganti Oli' }))
    const transaction = stubTransaction()

    const { res } = await invoke(createService, {
      params: { id: '1' },
      body: validServiceBody({ serviceType: 'Ganti Oli', mileage: 10000 }),
    })

    assert.equal(res.statusCode, 201)
    assert.equal((transaction.mock.calls[0].arguments[0] as unknown[]).length, 2) // service + schedule reset
    assert.equal(res.body.data.syncedSchedule.maintenanceType, 'Ganti Oli')
  })
})

describe('updateService', () => {
  test('responds 404 and updates nothing when the service does not exist', async () => {
    stubPrisma('serviceHistory', 'findUnique', async () => null)
    const update = stubPrisma('serviceHistory', 'update', async () => makeService())

    const { res } = await invoke(updateService, { params: { id: '5' }, body: { cost: 50000 } })

    assert.equal(res.statusCode, 404)
    assert.deepEqual(res.body, { success: false, message: 'Riwayat servis tidak ditemukan', error: null })
    assert.equal(update.mock.callCount(), 0)
  })

  test('rejects a future service date with 400', async () => {
    stubPrisma('serviceHistory', 'findUnique', async () => ({ ...makeService(), motorcycle: makeMotorcycle() }))
    const update = stubPrisma('serviceHistory', 'update', async () => makeService())

    const { res } = await invoke(updateService, {
      params: { id: '1' },
      body: { serviceDate: daysAhead(5).toISOString() },
    })

    assert.equal(res.statusCode, 400)
    assert.equal(update.mock.callCount(), 0)
  })

  test('sends only the provided fields to the update and leaves motorcycle mileage alone', async () => {
    stubPrisma('serviceHistory', 'findUnique', async () => ({ ...makeService({ id: 4 }), motorcycle: makeMotorcycle() }))
    const updated = makeService({ id: 4, cost: 50000 })
    const update = stubPrisma('serviceHistory', 'update', async () => updated)
    const updateMotorcycle = stubPrisma('motorcycle', 'update', async () => makeMotorcycle())

    const { res } = await invoke(updateService, { params: { id: '4' }, body: { cost: '50000' } })

    assert.deepEqual(update.mock.calls[0].arguments[0], { where: { id: 4 }, data: { cost: 50000 } })
    assert.equal(updateMotorcycle.mock.callCount(), 0)
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.body.data, updated)
  })

  test('raises motorcycle currentMileage when the updated service km exceeds it', async () => {
    stubPrisma('serviceHistory', 'findUnique', async () => ({
      ...makeService({ motorcycleId: 3 }),
      motorcycle: makeMotorcycle({ id: 3, currentMileage: 10000 }),
    }))
    stubPrisma('serviceHistory', 'update', async () => makeService({ mileage: 13000 }))
    const updateMotorcycle = stubPrisma('motorcycle', 'update', async () => makeMotorcycle())
    stubPrisma('maintenanceSchedule', 'findMany', async () => [])

    const { res } = await invoke(updateService, { params: { id: '1' }, body: { mileage: 13000 } })

    assert.equal(res.statusCode, 200)
    assert.deepEqual(updateMotorcycle.mock.calls[0].arguments[0], {
      where: { id: 3 },
      data: { currentMileage: 13000 },
    })
  })

  test(
    'resyncs the matching maintenance schedule when service km and date change',
    async () => {
      stubPrisma('serviceHistory', 'findUnique', async () => ({
        ...makeService({ serviceType: 'Ganti Oli' }),
        motorcycle: makeMotorcycle({ currentMileage: 12000 }),
      }))
      stubPrisma('serviceHistory', 'update', async () => makeService({ mileage: 11000 }))
      stubPrisma('maintenanceSchedule', 'findMany', async () => [makeSchedule({ id: 9, maintenanceType: 'Ganti Oli' })])
      const updateSchedule = stubPrisma('maintenanceSchedule', 'update', async () => makeSchedule({ id: 9 }))

      await invoke(updateService, {
        params: { id: '1' },
        body: { mileage: 11000, serviceDate: daysAgo(1).toISOString() },
      })

      assert.equal(updateSchedule.mock.callCount(), 1)
      assert.equal(updateSchedule.mock.calls[0].arguments[0].data.lastServiceMileage, 11000)
    }
  )
})

describe('deleteService', () => {
  test('responds 404 and deletes nothing when the service does not exist', async () => {
    stubPrisma('serviceHistory', 'findUnique', async () => null)
    const del = stubPrisma('serviceHistory', 'delete', async () => makeService())

    const { res } = await invoke(deleteService, { params: { id: '5' } })

    assert.equal(res.statusCode, 404)
    assert.equal(del.mock.callCount(), 0)
  })

  test('deletes the service by id and responds with that id', async () => {
    stubPrisma('serviceHistory', 'findUnique', async () => ({ ...makeService({ id: 5 }), motorcycle: makeMotorcycle() }))
    const del = stubPrisma('serviceHistory', 'delete', async () => makeService({ id: 5 }))

    const { res } = await invoke(deleteService, { params: { id: '5' } })

    assert.deepEqual(del.mock.calls[0].arguments[0], { where: { id: 5 } })
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.body, { success: true, message: 'Riwayat servis berhasil dihapus', data: { id: 5 } })
  })
})
