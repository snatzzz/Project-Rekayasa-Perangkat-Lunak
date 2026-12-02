import { z } from 'zod'

// Dates before this are typos or overflow (year 0001, negative years) and do not fit the DB column
const MIN_DATE = new Date('1950-01-01T00:00:00.000Z')
const MIN_DATE_MESSAGE = 'Tanggal tidak boleh sebelum tahun 1950'

// '', null, booleans and arrays must not be coerced to 0 by z.coerce.number()
const rejectNonNumeric = (value: unknown) =>
  (typeof value === 'string' && value.trim() === '') ||
  value === null ||
  typeof value === 'boolean' ||
  Array.isArray(value)
    ? Number.NaN
    : value

// z.coerce.date() turns null, false, 0 and [] into 1970-01-01: only date strings and Date objects pass
const rejectNonDate = (value: unknown) =>
  (typeof value === 'string' && value.trim() !== '') || value instanceof Date ? value : Number.NaN

const lastServiceMileageSchema = z.preprocess(
  rejectNonNumeric,
  z.coerce.number().int().min(0, 'Kilometer servis terakhir tidak boleh bernilai negatif').max(2147483647, 'Kilometer terlalu besar'),
)

const intervalKmSchema = z.preprocess(
  rejectNonNumeric,
  z.coerce.number().int().gt(0, 'Interval kilometer harus lebih dari 0').max(2147483647, 'Interval kilometer terlalu besar'),
)

const intervalDaysSchema = z.preprocess(
  rejectNonNumeric,
  z.coerce.number().int().gt(0, 'Interval hari harus lebih dari 0').max(3650, 'Interval hari maksimal 3650 hari (10 tahun)'),
)

const lastServiceDateSchema = z.preprocess(
  rejectNonDate,
  z.coerce.date({ message: 'Tanggal servis terakhir harus valid' }).min(MIN_DATE, MIN_DATE_MESSAGE),
)

export const createMaintenanceSchema = z.object({
  maintenanceType: z.string().trim().min(1, 'Jenis maintenance wajib diisi').max(191, 'Jenis maintenance maksimal 191 karakter'),
  intervalKm: intervalKmSchema,
  intervalDays: intervalDaysSchema,
  lastServiceMileage: lastServiceMileageSchema,
  lastServiceDate: lastServiceDateSchema,
})

export const updateMaintenanceSchema = z.object({
  maintenanceType: z.string().trim().min(1, 'Jenis maintenance wajib diisi').max(191, 'Jenis maintenance maksimal 191 karakter').optional(),
  intervalKm: intervalKmSchema.optional(),
  intervalDays: intervalDaysSchema.optional(),
  lastServiceMileage: lastServiceMileageSchema.optional(),
  lastServiceDate: lastServiceDateSchema.optional(),
})

export type CreateMaintenanceInput = z.infer<typeof createMaintenanceSchema>
export type UpdateMaintenanceInput = z.infer<typeof updateMaintenanceSchema>
