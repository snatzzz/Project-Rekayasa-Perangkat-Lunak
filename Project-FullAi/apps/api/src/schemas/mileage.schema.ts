import { z } from 'zod'

const mileageValueSchema = z.preprocess(
  (value) => {
    if (typeof value === 'string' && value.trim() === '') {
      return Number.NaN
    }
    if (typeof value === 'boolean') {
      return Number.NaN
    }
    if (Array.isArray(value) || value === null) {
      return Number.NaN
    }
    return value
  },
  z.coerce
    .number({ message: 'Kilometer harus berupa angka yang valid' })
    .int('Kilometer harus berupa bilangan bulat')
    .min(0, 'Kilometer tidak boleh bernilai negatif')
    .max(2147483647, 'Kilometer terlalu besar'),
)

const recordedAtSchema = z.preprocess(
  (value) => {
    if (value === undefined || value === null || value === '') {
      return undefined
    }
    // z.coerce.date() would turn false/true/[] into a 1970 timestamp
    if (typeof value === 'boolean' || Array.isArray(value)) {
      return Number.NaN
    }
    return value
  },
  z.coerce
    .date({ message: 'Format tanggal pencatatan tidak valid' })
    .min(new Date('1950-01-01T00:00:00.000Z'), 'Tanggal tidak boleh sebelum tahun 1950')
    .optional(),
)

export const createMileageSchema = z.object({
  mileage: mileageValueSchema,
  recordedAt: recordedAtSchema,
})

export type CreateMileageInput = z.infer<typeof createMileageSchema>

