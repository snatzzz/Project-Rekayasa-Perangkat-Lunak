import { invoke, makeMotorcycle, restorePrisma, stubPrisma } from '../tests/helpers/testHelpers.js'
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'

import { getMotorcycleRecommendation } from './recommendation.controller.js'

afterEach(() => restorePrisma())

test('rejects a negative motorcycle id with 400 without querying the database', async () => {
  const findUnique = stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

  const { res } = await invoke(getMotorcycleRecommendation, { params: { id: '-2' }, body: { complaint: 'rem blong' } })

  assert.equal(res.statusCode, 400)
  assert.equal(findUnique.mock.callCount(), 0)
})

test('responds 404 when the motorcycle does not exist', async () => {
  stubPrisma('motorcycle', 'findUnique', async () => null)

  const { res } = await invoke(getMotorcycleRecommendation, { params: { id: '9' }, body: { complaint: 'rem blong' } })

  assert.equal(res.statusCode, 404)
  assert.equal(res.body.message, 'Motor tidak ditemukan')
})

test('rejects a request without a complaint with 400', async () => {
  stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

  const { res } = await invoke(getMotorcycleRecommendation, { params: { id: '1' }, body: {} })

  assert.equal(res.statusCode, 400)
  assert.deepEqual(res.body, {
    success: false,
    message: 'Keluhan harus diisi minimal 3 karakter non-spasi',
    error: null,
  })
})

test('rejects a complaint with fewer than 3 non-space characters with 400', async () => {
  stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

  const { res } = await invoke(getMotorcycleRecommendation, { params: { id: '1' }, body: { complaint: '   ab   ' } })

  assert.equal(res.statusCode, 400)
  assert.equal(res.body.message, 'Keluhan harus diisi minimal 3 karakter non-spasi')
})

test('rejects a complaint longer than 500 characters with 400', async () => {
  stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle())

  const { res } = await invoke(getMotorcycleRecommendation, {
    params: { id: '1' },
    body: { complaint: 'a'.repeat(501) },
  })

  assert.equal(res.statusCode, 400)
  assert.equal(res.body.message, 'Keluhan tidak boleh melebihi 500 karakter')
})

test('responds 200 with the matched rule, motorcycle name and trimmed complaint', async () => {
  stubPrisma('motorcycle', 'findUnique', async () => makeMotorcycle({ id: 3, brand: 'Honda', model: 'Beat' }))

  const { res } = await invoke(getMotorcycleRecommendation, {
    params: { id: '3' },
    body: { complaint: '  Motor susah nyala di pagi hari  ' },
  })

  assert.equal(res.statusCode, 200)
  const { data } = res.body
  assert.equal(data.motorcycleId, 3)
  assert.equal(data.motorcycleName, 'Honda Beat')
  assert.equal(data.complaint, 'Motor susah nyala di pagi hari')
  assert.equal(data.isRecognized, true)
  assert.equal(data.matchedTopic, 'Motor Susah Dinyalakan / Starter Berat')
  assert.ok(data.disclaimer.length > 0)
})

test('forwards a database error to next', async () => {
  const dbError = new Error('db down')
  stubPrisma('motorcycle', 'findUnique', async () => {
    throw dbError
  })

  const { next } = await invoke(getMotorcycleRecommendation, { params: { id: '1' }, body: { complaint: 'rem blong' } })

  assert.equal(next.mock.calls[0].arguments[0], dbError)
})
