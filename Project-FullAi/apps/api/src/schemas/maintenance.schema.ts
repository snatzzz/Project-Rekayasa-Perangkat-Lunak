import { z } from 'zod'

// '', null, booleans and arrays must not be coerced to 0 by z.coerce.number()
const lastServiceMileageSchema = z.preprocess(
  (value) =>
    (typeof value === 'string' && value.trim() === '') ||
    value === null ||
    typeof value === 'boolean' ||
    Array.isArray(value)
      ? Number.NaN
      : value,
  z.coerce.number().int().min(0, 'Kilometer servis terakhir tidak boleh bernilai negatif'),
)

export const createMaintenanceSchema = z.object({
  maintenanceType: z.string().trim().min(1, 'Jenis maintenance wajib diisi'),
  intervalKm: z.coerce.number().int().gt(0, 'Interval kilometer harus lebih dari 0'),
  intervalDays: z.coerce.number().int().gt(0, 'Interval hari harus lebih dari 0').max(3650, 'Interval hari maksimal 3650 hari (10 tahun)'),
  lastServiceMileage: lastServiceMileageSchema,
  lastServiceDate: z.coerce.date({ message: 'Tanggal servis terakhir harus valid' }),
})

export const updateMaintenanceSchema = z.object({
  maintenanceType: z.string().trim().min(1, 'Jenis maintenance wajib diisi').optional(),
  intervalKm: z.coerce.number().int().gt(0, 'Interval kilometer harus lebih dari 0').optional(),
  intervalDays: z.coerce.number().int().gt(0, 'Interval hari harus lebih dari 0').max(3650, 'Interval hari maksimal 3650 hari (10 tahun)').optional(),
  lastServiceMileage: lastServiceMileageSchema.optional(),
  lastServiceDate: z.coerce.date().optional(),
})

export type CreateMaintenanceInput = z.infer<typeof createMaintenanceSchema>
export type UpdateMaintenanceInput = z.infer<typeof updateMaintenanceSchema>
