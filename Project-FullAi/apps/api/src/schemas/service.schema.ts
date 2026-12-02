import { z } from 'zod'

// Dates before this are typos or overflow (year 0001, negative years) and do not fit the DB column
const MIN_DATE = new Date('1950-01-01T00:00:00.000Z')
const MIN_DATE_MESSAGE = 'Tanggal tidak boleh sebelum tahun 1950'

// '', null, booleans and arrays must not be coerced to 0 by z.coerce.number()
const mileageSchema = z.preprocess(
  (value) =>
    (typeof value === 'string' && value.trim() === '') ||
    value === null ||
    typeof value === 'boolean' ||
    Array.isArray(value)
      ? Number.NaN
      : value,
  z.coerce.number().int().min(0, 'Kilometer tidak boleh bernilai negatif').max(2147483647, 'Kilometer terlalu besar'),
)

export const createServiceSchema = z.object({
  serviceType: z.string().trim().min(1, 'Jenis servis wajib diisi').max(191, 'Jenis servis maksimal 191 karakter'),
  serviceDate: z.coerce.date({ message: 'Tanggal servis harus valid' }).min(MIN_DATE, MIN_DATE_MESSAGE),
  mileage: mileageSchema,
  cost: z.coerce.number().min(0, 'Biaya tidak boleh bernilai negatif').max(1e9, 'Biaya maksimal 1.000.000.000'),
  notes: z.string().trim().max(2000, 'Catatan maksimal 2000 karakter').optional().nullable(),
})

export const updateServiceSchema = z.object({
  serviceType: z.string().trim().min(1, 'Jenis servis wajib diisi').max(191, 'Jenis servis maksimal 191 karakter').optional(),
  serviceDate: z.coerce.date().min(MIN_DATE, MIN_DATE_MESSAGE).optional(),
  mileage: mileageSchema.optional(),
  cost: z.coerce.number().min(0, 'Biaya tidak boleh bernilai negatif').max(1e9, 'Biaya maksimal 1.000.000.000').optional(),
  notes: z.string().trim().max(2000, 'Catatan maksimal 2000 karakter').optional().nullable(),
})

export type CreateServiceInput = z.infer<typeof createServiceSchema>
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>
