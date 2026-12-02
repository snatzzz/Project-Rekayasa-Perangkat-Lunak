import assert from 'node:assert/strict'
import { test } from 'node:test'

import { getRecommendations } from './recommendation.service.js'
import { recommendationSchema } from '../schemas/recommendation.schema.js'

test('validates complaint input schema requiring minimum 3 characters', () => {
  const resultValid = recommendationSchema.safeParse({ complaint: 'rem blong' })
  assert.equal(resultValid.success, true)

  const resultShort = recommendationSchema.safeParse({ complaint: 'hi' })
  assert.equal(resultShort.success, false)

  const resultEmpty = recommendationSchema.safeParse({ complaint: '   ' })
  assert.equal(resultEmpty.success, false)
})

test('matches hard_start rule keywords and returns TINGGI urgency', () => {
  const result = getRecommendations('motor susah starter pagi hari aki ngedrop')

  assert.equal(result.isRecognized, true)
  assert.equal(result.matchedTopic, 'Motor Susah Dinyalakan / Starter Berat')
  assert.equal(result.urgency, 'TINGGI')
  assert.ok(result.recommendations.length > 0)
  assert.ok(result.disclaimer.length > 0)
})

test('matches vibration rule keywords and returns SEDANG urgency', () => {
  const result = getRecommendations('motor bergetar dan gredek saat tarikan awal')

  assert.equal(result.isRecognized, true)
  assert.equal(result.matchedTopic, 'Motor Bergetar / Gredek di Kecepatan Rendah')
  assert.equal(result.urgency, 'SEDANG')
  assert.ok(result.recommendations.some((r) => r.toLowerCase().includes('cvt')))
})

test('matches brake_issue rule keywords', () => {
  const result = getRecommendations('rem belakang berdecit dan kurang pakem')

  assert.equal(result.isRecognized, true)
  assert.equal(result.matchedTopic, 'Rem Kurang Pakem / Berdecit')
  assert.equal(result.urgency, 'TINGGI')
  assert.ok(result.recommendations.some((r) => r.toLowerCase().includes('kampas rem')))
})

test('matches overheating rule keywords', () => {
  const result = getRecommendations('suhu radiator panas dan mendidih coolant bocor')

  assert.equal(result.isRecognized, true)
  assert.equal(result.matchedTopic, 'Mesin Cepat Panas / Indikator Overheat Menyala')
  assert.equal(result.urgency, 'TINGGI')
  assert.ok(result.recommendations.some((r) => r.toLowerCase().includes('radiator')))
})

test('returns safe fallback recommendations for unrecognized complaints', () => {
  const result = getRecommendations('cat body motor lecet tergores kunci')

  assert.equal(result.isRecognized, false)
  assert.equal(result.matchedTopic, null)
  assert.equal(result.urgency, null)
  assert.ok(result.recommendations.length > 0)
  assert.ok(result.recommendations[0].includes('belum dapat dikenali'))
})

const DISCLAIMER =
  'Rekomendasi ini bersifat umum dan awal berbasis rule-based, bukan diagnosis teknis pasti dari bengkel profesional.'

test('matches hard_start rule via the "mogok" keyword', () => {
  const result = getRecommendations('motor sering mogok di jalan')

  assert.equal(result.matchedTopic, 'Motor Susah Dinyalakan / Starter Berat')
})

test('matches heavy_pull rule keywords and returns SEDANG urgency', () => {
  const result = getRecommendations('tarikan berat dan loyo saat menanjak')

  assert.equal(result.isRecognized, true)
  assert.equal(result.matchedTopic, 'Tarikan Berat / Tenaga Ngempos')
  assert.equal(result.urgency, 'SEDANG')
})

test('matches engine_noise rule keywords and returns TINGGI urgency', () => {
  const result = getRecommendations('suara mesin kasar dan bunyi klotok')

  assert.equal(result.matchedTopic, 'Suara Mesin Kasar / Berisik / Ngelitik')
  assert.equal(result.urgency, 'TINGGI')
  assert.ok(result.recommendations.some((r) => r.toLowerCase().includes('oli mesin')))
})

test('matches unstable_steering rule keywords and returns TINGGI urgency', () => {
  const result = getRecommendations('stang oleng saat kecepatan tinggi')

  assert.equal(result.matchedTopic, 'Stang Kemudi Oleng / Tidak Stabil')
  assert.equal(result.urgency, 'TINGGI')
  assert.ok(result.recommendations.some((r) => r.toLowerCase().includes('komstir')))
})

test('matches keywords case-insensitively for fully uppercase input', () => {
  const result = getRecommendations('REM BLONG')

  assert.equal(result.matchedTopic, 'Rem Kurang Pakem / Berdecit')
})

test('matches keywords case-insensitively for mixed-case input', () => {
  const result = getRecommendations('Mesin OverHeat terus')

  assert.equal(result.matchedTopic, 'Mesin Cepat Panas / Indikator Overheat Menyala')
})

test('matches keywords surrounded by punctuation', () => {
  const result = getRecommendations('Mogok!!!')

  assert.equal(result.matchedTopic, 'Motor Susah Dinyalakan / Starter Berat')
})

test('resolves multiple complaints to the higher-priority rule (brake before overheating)', () => {
  const result = getRecommendations('mesin panas dan rem blong')

  assert.equal(result.matchedTopic, 'Rem Kurang Pakem / Berdecit')
})

test('resolves multiple complaints to the higher-priority rule (hard_start before vibration)', () => {
  const result = getRecommendations('susah starter dan bodi bergetar')

  assert.equal(result.matchedTopic, 'Motor Susah Dinyalakan / Starter Berat')
})

test('includes the rule-based disclaimer on a recognized complaint', () => {
  const result = getRecommendations('rem blong')

  assert.equal(result.disclaimer, DISCLAIMER)
})

test('includes the same disclaimer on an unrecognized complaint', () => {
  const result = getRecommendations('lampu sein tidak kedip')

  assert.equal(result.isRecognized, false)
  assert.equal(result.disclaimer, DISCLAIMER)
})

test('fallback advises a physical inspection by a technician', () => {
  const result = getRecommendations('spion longgar')

  assert.equal(result.recommendations.length, 2)
  assert.match(result.recommendations[1], /teknisi bengkel/)
})

test('returns the fallback for an empty complaint without throwing', () => {
  const result = getRecommendations('')

  assert.equal(result.isRecognized, false)
  assert.equal(result.matchedTopic, null)
})

test('returns the fallback for a whitespace-only complaint', () => {
  const result = getRecommendations('     ')

  assert.equal(result.isRecognized, false)
})

test(
  'does not match hard_start when "mati" only appears inside "matic"',
  () => {
    const result = getRecommendations('motor matic saya bergetar')

    assert.equal(result.matchedTopic, 'Motor Bergetar / Gredek di Kecepatan Rendah')
  }
)

test(
  'does not match hard_start when "aki" only appears inside "kaki-kaki"',
  () => {
    const result = getRecommendations('kaki-kaki motor bunyi klotok')

    assert.equal(result.matchedTopic, 'Suara Mesin Kasar / Berisik / Ngelitik')
  }
)

for (const [complaint, topic] of [
  ['mesin memanas terus', 'Mesin Cepat Panas / Indikator Overheat Menyala'],
  ['motor memanaskan diri saat macet', 'Mesin Cepat Panas / Indikator Overheat Menyala'],
  ['susah mengerem di turunan', 'Rem Kurang Pakem / Berdecit'],
  ['motor sulit menarik di tanjakan', 'Tarikan Berat / Tenaga Ngempos'],
] as const) {
  test(`recognizes "${complaint}" via verb form keyword`, () => {
    assert.equal(getRecommendations(complaint).matchedTopic, topic)
  })
}
