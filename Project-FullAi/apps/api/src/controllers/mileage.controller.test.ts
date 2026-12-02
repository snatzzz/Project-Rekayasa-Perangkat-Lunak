import { daysAhead, invoke, makeMotorcycle, restorePrisma, stubPrisma, stubTransaction } from '../tests/helpers/testHelpers.js'
import assert from 'node:assert/strict'
import { afterEach, describe, test } from 'node:test'
import { ZodError } from 'zod'

import { addMileageRecord, getMileageRecords } from './mileage.controller.js'

afterEach(() => restorePrisma())

describe('getMileageRecords', () => {
  test('rejects a non-numeric motorcycle id with 400 without querying the database', async () => {
    const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

    const { res } = await invoke(getMileageRecords, { params: { id: 'abc' } })

    assert.equal(res.statusCode, 400)
    assert.deepEqual(res.body, { success: false, message: 'ID motor tidak valid', error: null })
    assert.equal(findUnique.mock.callCount(), 0)
  })

  test('responds 404 and skips the records query when the motorcycle does not exist', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => null)
    const findMany = stubPrisma('mileageRecord', 'findMany', async () => [])

    const { res } = await invoke(getMileageRecords, { params: { id: '2' } })

    assert.equal(res.statusCode, 404)
    assert.equal(findMany.mock.callCount(), 0)
  })

  test('responds 200 with the current mileage and the records', async () => {
    const records = [{ id: 2, motorcycleId: 1, mileage: 10000, recordedAt: new Date() }]
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    stubPrisma('mileageRecord', 'findMany', async () => records)

    const { res } = await invoke(getMileageRecords, { params: { id: '1' } })

    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.body, {
      success: true,
      message: 'Riwayat kilometer berhasil diambil',
      data: { currentMileage: 10000, records },
    })
  })

  test('queries only the motorcycle records, newest first with id as tie-breaker', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 6 }))
    const findMany = stubPrisma('mileageRecord', 'findMany', async () => [])

    await invoke(getMileageRecords, { params: { id: '6' } })

    assert.deepEqual(findMany.mock.calls[0].arguments[0], {
      where: { motorcycleId: 6 },
      orderBy: [{ recordedAt: 'desc' }, { id: 'desc' }],
    })
  })

  test('forwards a database error to next', async () => {
    const dbError = new Error('timeout')
    stubPrisma('motorcycle', 'findUnique', async () => {
      throw dbError
    })

    const { res, next } = await invoke(getMileageRecords, { params: { id: '1' } })

    assert.equal(next.mock.calls[0].arguments[0], dbError)
    assert.equal(res.statusCode, undefined)
  })
})

describe('addMileageRecord', () => {
  test('rejects a negative motorcycle id with 400 without querying the database', async () => {
    const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

    const { res } = await invoke(addMileageRecord, { params: { id: '-5' }, body: { mileage: 12000 } })

    assert.equal(res.statusCode, 400)
    assert.equal(findUnique.mock.callCount(), 0)
  })

  test('forwards a ZodError for a negative mileage without querying the database', async () => {
    const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

    const { next } = await invoke(addMileageRecord, { params: { id: '1' }, body: { mileage: -10 } })

    assert.ok(next.mock.calls[0].arguments[0] instanceof ZodError)
    assert.equal(findUnique.mock.callCount(), 0)
  })

  test('responds 404 and starts no transaction when the motorcycle does not exist', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => null)
    const transaction = stubTransaction()

    const { res } = await invoke(addMileageRecord, { params: { id: '1' }, body: { mileage: 12000 } })

    assert.equal(res.statusCode, 404)
    assert.equal(transaction.mock.callCount(), 0)
  })

  test('rejects a mileage lower than the current mileage with 400', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    const transaction = stubTransaction()

    const { res } = await invoke(addMileageRecord, { params: { id: '1' }, body: { mileage: 9500 } })

    assert.equal(res.statusCode, 400)
    assert.match(res.body.message, /tidak boleh lebih rendah/)
    assert.equal(transaction.mock.callCount(), 0)
  })

  test('rejects a recordedAt date in the future with 400', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    const transaction = stubTransaction()

    const { res } = await invoke(addMileageRecord, {
      params: { id: '1' },
      body: { mileage: 11000, recordedAt: daysAhead(2).toISOString() },
    })

    assert.equal(res.statusCode, 400)
    assert.equal(res.body.message, 'Tanggal pencatatan kilometer tidak boleh di masa depan')
    assert.equal(transaction.mock.callCount(), 0)
  })

  test('creates the record and updates currentMileage in one transaction, responding 201', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 2, currentMileage: 10000 }))
    const record = { id: 11, motorcycleId: 2, mileage: 11500, recordedAt: new Date() }
    const create = stubPrisma('mileageRecord', 'create', async () => record)
    const updateMany = stubPrisma('motorcycle', 'updateMany', async () => ({ count: 1 }))
    const transaction = stubTransaction()

    const { res } = await invoke(addMileageRecord, { params: { id: '2' }, body: { mileage: '11500' } })

    assert.equal(transaction.mock.callCount(), 1)
    const { data } = create.mock.calls[0].arguments[0]
    assert.equal(data.motorcycleId, 2)
    assert.equal(data.mileage, 11500)
    assert.ok(Math.abs(data.recordedAt.getTime() - Date.now()) < 5000, 'recordedAt defaults to now')
    assert.deepEqual(updateMany.mock.calls[0].arguments[0], {
      where: { id: 2, currentMileage: { lte: 11500 } },
      data: { currentMileage: 11500 },
    })
    assert.equal(res.statusCode, 201)
    assert.deepEqual(res.body, {
      success: true,
      message: 'Kilometer berhasil dicatat dan diperbarui',
      data: { record, currentMileage: 11500 },
    })
  })

  test('accepts a mileage equal to the current mileage', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ currentMileage: 10000 }))
    stubPrisma('mileageRecord', 'create', async () => ({ id: 1 }))
    stubPrisma('motorcycle', 'updateMany', async () => ({ count: 1 }))
    stubTransaction()

    const { res } = await invoke(addMileageRecord, { params: { id: '1' }, body: { mileage: 10000 } })

    assert.equal(res.statusCode, 201)
  })

  // P13-09 (#9): the km check ran before the write, so a concurrent higher reading could be overwritten
  test('P13-09: answers 409 and writes no record when km rose concurrently above the new reading', async () => {
    stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 2, currentMileage: 10000 }))
    const updateMany = stubPrisma('motorcycle', 'updateMany', async () => ({ count: 0 }))
    const update = stubPrisma('motorcycle', 'update', async () => makeMotorcycle({ id: 2, currentMileage: 12000 }))
    const create = stubPrisma('mileageRecord', 'create', async () => ({ id: 1 }))
    stubTransaction()

    const { res } = await invoke(addMileageRecord, { params: { id: '2' }, body: { mileage: 12000 } })

    assert.equal(updateMany.mock.callCount(), 1)
    assert.equal(update.mock.callCount(), 0)
    assert.equal(create.mock.callCount(), 0)
    assert.equal(res.statusCode, 409)
    assert.equal(res.body.success, false)
  })
})
