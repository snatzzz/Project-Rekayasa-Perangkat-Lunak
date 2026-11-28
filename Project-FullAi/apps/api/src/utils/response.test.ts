import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Response } from 'express'

import { sendError, sendSuccess } from './response.js'

interface FakeResponse {
  statusCode: number | undefined
  body: unknown
  status(code: number): FakeResponse
  json(payload: unknown): FakeResponse
}

function createFakeResponse(): FakeResponse {
  const res: FakeResponse = {
    statusCode: undefined,
    body: undefined,
    status(code) {
      res.statusCode = code
      return res
    },
    json(payload) {
      res.body = payload
      return res
    },
  }
  return res
}

test('sendSuccess responds with status 200 and a success payload by default', () => {
  const res = createFakeResponse()

  sendSuccess(res as unknown as Response, 'Data berhasil diambil', { id: 1 })

  assert.equal(res.statusCode, 200)
  assert.deepEqual(res.body, { success: true, message: 'Data berhasil diambil', data: { id: 1 } })
})

test('sendSuccess uses a custom status code when provided', () => {
  const res = createFakeResponse()

  sendSuccess(res as unknown as Response, 'Motor berhasil ditambahkan', { id: 7 }, 201)

  assert.equal(res.statusCode, 201)
})

test('sendSuccess returns the result of res.json so handlers can return it', () => {
  const res = createFakeResponse()

  const returned = sendSuccess(res as unknown as Response, 'OK', null)

  assert.equal(returned, res)
})

test('sendError responds with status 400 and omits the error key when error is undefined', () => {
  const res = createFakeResponse()

  sendError(res as unknown as Response, 'Input tidak valid')

  assert.equal(res.statusCode, 400)
  assert.deepEqual(res.body, { success: false, message: 'Input tidak valid' })
  assert.ok(!Object.hasOwn(res.body as object, 'error'))
})

test('sendError includes error details and uses a custom status code', () => {
  const res = createFakeResponse()

  sendError(res as unknown as Response, 'Motor tidak ditemukan', ['id: 99'], 404)

  assert.equal(res.statusCode, 404)
  assert.deepEqual(res.body, { success: false, message: 'Motor tidak ditemukan', error: ['id: 99'] })
})

test('sendError keeps an explicit null error in the payload', () => {
  const res = createFakeResponse()

  sendError(res as unknown as Response, 'Data tidak ditemukan', null, 404)

  assert.deepEqual(res.body, { success: false, message: 'Data tidak ditemukan', error: null })
})
