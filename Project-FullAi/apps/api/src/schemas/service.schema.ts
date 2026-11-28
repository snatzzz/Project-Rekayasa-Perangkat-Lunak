import { z } from 'zod'

// '', null, booleans and arrays must not be coerced to 0 by z.coerce.number()
const mileageSchema = z.preprocess(
  (value) =>
    (typeof value === 'string' && value.trim() === '') ||
    value === null ||
    typeof value === 'boolean' ||
    Array.isArray(value)
      ? Number.NaN
      : value,
  z.coerce.number().int().min(0, 'Kilometer tidak boleh bernilai negatif'),
)

export const createServiceSchema = z.object({
  serviceType: z.string().trim().min(1, 'Jenis servis wajib diisi'),
  serviceDate: z.coerce.date({ message: 'Tanggal servis harus valid' }),
  mileage: mileageSchema,
  cost: z.coerce.number().min(0, 'Biaya tidak boleh bernilai negatif'),
  notes: z.string().trim().optional().nullable(),
})

export const updateServiceSchema = z.object({
  serviceType: z.string().trim().min(1, 'Jenis servis wajib diisi').optional(),
  serviceDate: z.coerce.date().optional(),
  mileage: mileageSchema.optional(),
  cost: z.coerce.number().min(0, 'Biaya tidak boleh bernilai negatif').optional(),
  notes: z.string().trim().optional().nullable(),
})

export type CreateServiceInput = z.infer<typeof createServiceSchema>
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>
