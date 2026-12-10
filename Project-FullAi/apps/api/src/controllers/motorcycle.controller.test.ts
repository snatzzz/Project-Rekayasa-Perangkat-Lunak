import { invoke, makeMotorcycle, restorePrisma, stubPrisma, stubTransaction } from '../tests/helpers/testHelpers.js'
import assert from 'node:assert/strict'
import { afterEach, describe, test } from 'node:test'
import { ZodError } from 'zod'

import {
  createMotorcycle,
  deleteMotorcycle,
  getAllMotorcycles,
  getMotorcycleById,
  updateMotorcycle,
} from './motorcycle.controller.js'

afterEach(() => restorePrisma())

describe('getAllMotorcycles', () => {
  test('responds 200 with the motorcycle list in the standard success payload', async () => {
    const list = [makeMotorcycle({ id: 2 }), makeMotorcycle({ id: 1 })]
    stubPrisma('motorcycle', 'findMany', async () => list)

    const { res, next } = await invoke(getAllMotorcycles)

    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.body, { success: true, message: 'Daftar motor berhasil diambil', data: list })
    assert.equal(next.mock.callCount(), 0)
  })

  test('lists only the logged-in user, newest first with id as tie-breaker, with relation counts', async () => {
    const findMany = stubPrisma('motorcycle', 'findMany', async () => [])

    await invoke(getAllMotorcycles, { userId: 7 })

    assert.deepEqual(findMany.mock.calls[0].arguments[0], {
      where: { userId: 7 },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: {
        _count: { select: { mileageRecords: true, serviceHistories: true, maintenanceSchedules: true } },
      },
    })
  })

  test('forwards a database error to next without sending a response', async () => {
    const dbError = new Error('connection lost')
    stubPrisma('motorcycle', 'findMany', async () => {
      throw dbError
    })

    const { res, next } = await invoke(getAllMotorcycles)

    assert.equal(next.mock.calls[0].arguments[0], dbError)
    assert.equal(res.statusCode, undefined)
  })
})

describe('getMotorcycleById', () => {
  test('rejects a non-numeric id with 400 without querying the database', async () => {
    const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

    const { res } = await invoke(getMotorcycleById, { params: { id: 'abc' } })

    assert.equal(res.statusCode, 400)
    assert.deepEqual(res.body, { success: false, message: 'ID motor tidak valid', error: null })
    assert.equal(findUnique.mock.callCount(), 0)
  })

  test('rejects id 0 with 400', async () => {
    const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

    const { res } = await invoke(getMotorcycleById, { params: { id: '0' } })

    assert.equal(res.statusCode, 400)
    assert.equal(findUnique.mock.callCount(), 0)
  })

  test('rejects a negative id with 400', async () => {
    const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

    const { res } = await invoke(getMotorcycleById, { params: { id: '-3' } })

    assert.equal(res.statusCode, 400)
    assert.equal(findUnique.mock.callCount(), 0)
  })

  test('responds 404 when the motorcycle does not exist', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => null)

    const { res } = await invoke(getMotorcycleById, { params: { id: '99' } })

    assert.equal(res.statusCode, 404)
    assert.deepEqual(res.body, { success: false, message: 'Motor tidak ditemukan', error: null })
  })

  test('looks up by the parsed numeric id and responds 200 with the motorcycle', async () => {
    const motorcycle = makeMotorcycle({ id: 7 })
    const findUnique = stubPrisma('motorcycle', 'findUnique', async () => motorcycle)

    const { res } = await invoke(getMotorcycleById, { params: { id: '7' } })

    assert.deepEqual(findUnique.mock.calls[0].arguments[0], { where: { id: 7 } })
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.body, { success: true, message: 'Data motor berhasil diambil', data: motorcycle })
  })
})

describe('createMotorcycle', () => {
  test('responds 201 and creates the motorcycle with an initial mileage record of the same km', async () => {
    const created = makeMotorcycle({ id: 5, currentMileage: 1500 })
    const create = stubPrisma('motorcycle', 'create', async () => created)

    const { res } = await invoke(createMotorcycle, {
      body: { brand: '  Yamaha ', model: ' NMAX ', year: 2022, currentMileage: 1500, userId: 99 },
      userId: 7,
    })

    const { data } = create.mock.calls[0].arguments[0]
    assert.equal(data.brand, 'Yamaha')
    assert.equal(data.model, 'NMAX')
    assert.equal(data.currentMileage, 1500)
    // Owner comes from the session, never from the request body
    assert.equal(data.userId, 7)
    assert.equal(data.mileageRecords.create.mileage, 1500)
    assert.ok(data.mileageRecords.create.recordedAt instanceof Date)
    assert.equal(res.statusCode, 201)
    assert.deepEqual(res.body, { success: true, message: 'Motor berhasil ditambahkan', data: created })
  })

  test('coerces numeric strings for year and currentMileage before saving', async () => {
    const create = stubPrisma('motorcycle', 'create', async () => makeMotorcycle())

    await invoke(createMotorcycle, {
      body: { brand: 'Honda', model: 'Vario', year: '2021', currentMileage: '2500' },
    })

    const { data } = create.mock.calls[0].arguments[0]
    assert.equal(data.year, 2021)
    assert.equal(data.currentMileage, 2500)
  })

  test('forwards a ZodError to next and does not create when brand is missing', async () => {
    const create = stubPrisma('motorcycle', 'create', async () => makeMotorcycle())

    const { res, next } = await invoke(createMotorcycle, {
      body: { model: 'Beat', year: 2020, currentMileage: 0 },
    })

    assert.ok(next.mock.calls[0].arguments[0] instanceof ZodError)
    assert.equal(create.mock.callCount(), 0)
    assert.equal(res.statusCode, undefined)
  })

  test('forwards a database error from create to next', async () => {
    const dbError = new Error('insert failed')
    stubPrisma('motorcycle', 'create', async () => {
      throw dbError
    })

    const { next } = await invoke(createMotorcycle, {
      body: { brand: 'Honda', model: 'Beat', year: 2020, currentMileage: 0 },
    })

    assert.equal(next.mock.calls[0].arguments[0], dbError)
  })
})

describe('updateMotorcycle', () => {
  test('rejects an invalid id with 400 without querying the database', async () => {
    const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

    const { res } = await invoke(updateMotorcycle, { params: { id: 'x1' }, body: { brand: 'Suzuki' } })

    assert.equal(res.statusCode, 400)
    assert.equal(findUnique.mock.callCount(), 0)
  })

  test('forwards a ZodError for an empty update body without querying the database', async () => {
    const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

    const { next } = await invoke(updateMotorcycle, { params: { id: '1' }, body: {} })

    assert.ok(next.mock.calls[0].arguments[0] instanceof ZodError)
    assert.equal(findUnique.mock.callCount(), 0)
  })

  test('responds 404 and does not update when the motorcycle does not exist', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => null)
    const update = stubPrisma('motorcycle', 'update', async () => makeMotorcycle())

    const { res } = await invoke(updateMotorcycle, { params: { id: '1' }, body: { brand: 'Suzuki' } })

    assert.equal(res.statusCode, 404)
    assert.equal(update.mock.callCount(), 0)
  })

  test('rejects a currentMileage lower than the stored mileage with 400', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    const update = stubPrisma('motorcycle', 'update', async () => makeMotorcycle())

    const { res } = await invoke(updateMotorcycle, { params: { id: '1' }, body: { currentMileage: 9999 } })

    assert.equal(res.statusCode, 400)
    assert.equal(res.body.success, false)
    assert.match(res.body.message, /tidak boleh lebih rendah/)
    assert.equal(update.mock.callCount(), 0)
  })

  test('records a new mileage entry when currentMileage increases', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 3, currentMileage: 10000 }))
    const updated = makeMotorcycle({ id: 3, currentMileage: 12000 })
    const update = stubPrisma('motorcycle', 'update', async () => updated)
    const createRecord = stubPrisma('mileageRecord', 'create', async () => ({}))
    stubTransaction()

    const { res } = await invoke(updateMotorcycle, { params: { id: '3' }, body: { currentMileage: 12000 } })

    assert.deepEqual(update.mock.calls[0].arguments[0], { where: { id: 3 }, data: { currentMileage: 12000 } })
    const { data } = createRecord.mock.calls[0].arguments[0]
    assert.equal(data.motorcycleId, 3)
    assert.equal(data.mileage, 12000)
    assert.ok(data.recordedAt instanceof Date)
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.body.data, updated)
  })

  test('does not create a mileage record when only brand changes', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())
    stubPrisma('motorcycle', 'update', async () => makeMotorcycle({ brand: 'Suzuki' }))
    const createRecord = stubPrisma('mileageRecord', 'create', async () => ({}))
    stubTransaction()

    const { res } = await invoke(updateMotorcycle, { params: { id: '1' }, body: { brand: 'Suzuki' } })

    assert.equal(res.statusCode, 200)
    assert.equal(createRecord.mock.callCount(), 0)
  })

  test('does not create a mileage record when currentMileage is unchanged', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    stubPrisma('motorcycle', 'update', async () => makeMotorcycle())
    const createRecord = stubPrisma('mileageRecord', 'create', async () => ({}))
    stubTransaction()

    const { res } = await invoke(updateMotorcycle, { params: { id: '1' }, body: { currentMileage: 10000 } })

    assert.equal(res.statusCode, 200)
    assert.equal(createRecord.mock.callCount(), 0)
  })

  // P13-09 (#9): km was updated first, so a failing mileage record left km changed without history
  test('P13-09: sends the km update and the mileage record as one transaction', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 3, currentMileage: 10000 }))
    stubPrisma('motorcycle', 'update', async () => makeMotorcycle({ id: 3, currentMileage: 12000 }))
    const dbError = new Error('insert failed')
    stubPrisma('mileageRecord', 'create', async () => {
      throw dbError
    })
    const transaction = stubTransaction()

    const { res, next } = await invoke(updateMotorcycle, { params: { id: '3' }, body: { currentMileage: 12000 } })

    assert.equal(transaction.mock.callCount(), 1)
    assert.equal((transaction.mock.calls[0].arguments[0] as unknown[]).length, 2)
    assert.equal(next.mock.calls[0].arguments[0], dbError)
    assert.equal(res.statusCode, undefined)
  })
})

describe('deleteMotorcycle', () => {
  test('rejects an invalid id with 400 without querying the database', async () => {
    const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

    const { res } = await invoke(deleteMotorcycle, { params: { id: '-1' } })

    assert.equal(res.statusCode, 400)
    assert.equal(findUnique.mock.callCount(), 0)
  })

  test('responds 404 and starts no transaction when the motorcycle does not exist', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => null)
    const transaction = stubTransaction()

    const { res } = await invoke(deleteMotorcycle, { params: { id: '8' } })

    assert.equal(res.statusCode, 404)
    assert.equal(transaction.mock.callCount(), 0)
  })

  test('deletes child records and the motorcycle in a single transaction', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 4 }))
    const delMileage = stubPrisma('mileageRecord', 'deleteMany', async () => ({ count: 2 }))
    const delServices = stubPrisma('serviceHistory', 'deleteMany', async () => ({ count: 1 }))
    const delSchedules = stubPrisma('maintenanceSchedule', 'deleteMany', async () => ({ count: 3 }))
    const delMotorcycle = stubPrisma('motorcycle', 'delete', async () => makeMotorcycle({ id: 4 }))
    const transaction = stubTransaction()

    const { res } = await invoke(deleteMotorcycle, { params: { id: '4' } })

    assert.equal(transaction.mock.callCount(), 1)
    assert.equal((transaction.mock.calls[0].arguments[0] as unknown[]).length, 4)
    for (const del of [delMileage, delServices, delSchedules]) {
      assert.deepEqual(del.mock.calls[0].arguments[0], { where: { motorcycleId: 4 } })
    }
    assert.deepEqual(delMotorcycle.mock.calls[0].arguments[0], { where: { id: 4 } })
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.body, { success: true, message: 'Motor berhasil dihapus', data: { id: 4 } })
  })
})
