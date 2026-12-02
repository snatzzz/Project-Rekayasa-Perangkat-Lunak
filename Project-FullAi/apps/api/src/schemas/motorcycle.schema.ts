import { z } from 'zod'

const currentYear = new Date().getFullYear()

// '', null, booleans and arrays must not be coerced to 0 by z.coerce.number()
const rejectNonNumeric = (value: unknown) =>
  (typeof value === 'string' && value.trim() === '') ||
  value === null ||
  typeof value === 'boolean' ||
  Array.isArray(value)
    ? Number.NaN
    : value

const mileageSchema = z.preprocess(
  rejectNonNumeric,
  z.coerce
    .number()
    .int()
    .min(0, 'Kilometer saat ini tidak boleh bernilai negatif')
    .max(2147483647, 'Kilometer terlalu besar'),
)

const yearSchema = z.preprocess(
  rejectNonNumeric,
  z.coerce
    .number()
    .int()
    .min(1950, 'Tahun motor tidak valid')
    .max(
      currentYear + 1,
      'Tahun motor tidak boleh melebihi tahun depan',
    ),
)

export const createMotorcycleSchema = z.object({
  brand: z.string().trim().min(1, 'Merk motor wajib diisi').max(191, 'Merk motor maksimal 191 karakter'),
  model: z.string().trim().min(1, 'Model motor wajib diisi').max(191, 'Model motor maksimal 191 karakter'),
  year: yearSchema,
  currentMileage: mileageSchema,
})

export const updateMotorcycleSchema = z
  .object({
    brand: z.string().trim().min(1, 'Merk motor wajib diisi').max(191, 'Merk motor maksimal 191 karakter').optional(),
    model: z.string().trim().min(1, 'Model motor wajib diisi').max(191, 'Model motor maksimal 191 karakter').optional(),
    year: yearSchema.optional(),
    currentMileage: mileageSchema.optional(),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    'Minimal satu field harus diisi untuk memperbarui data motor',
  )

export type CreateMotorcycleInput = z.infer<
  typeof createMotorcycleSchema
>

export type UpdateMotorcycleInput = z.infer<
  typeof updateMotorcycleSchema
>
