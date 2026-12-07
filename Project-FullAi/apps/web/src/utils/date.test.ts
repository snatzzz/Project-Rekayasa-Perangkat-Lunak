import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDatePicker } from './date.ts'

test('openDatePicker: memanggil showPicker pada kolom tanggal', () => {
  let called = 0
  openDatePicker({ showPicker: () => { called++ } })
  assert.equal(called, 1)
})

test('openDatePicker: browser tanpa showPicker tidak melempar error', () => {
  assert.doesNotThrow(() => openDatePicker({}))
})

test('openDatePicker: showPicker yang melempar error tidak merusak kolom', () => {
  assert.doesNotThrow(() =>
    openDatePicker({
      showPicker: () => {
        throw new DOMException('not allowed', 'NotAllowedError')
      },
    })
  )
})
