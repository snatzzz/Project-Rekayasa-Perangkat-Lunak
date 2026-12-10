import { z } from 'zod'

// "@" is refused so that the login field can tell a name from an email
const nameSchema = z
  .string()
  .transform((value) => value.trim().replace(/\s+/g, ' '))
  .pipe(
    z
      .string()
      .min(3, 'Nama minimal 3 karakter')
      .max(50, 'Nama maksimal 50 karakter')
      .regex(/^[^@]*$/, 'Nama tidak boleh mengandung karakter @'),
  )

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Format email tidak valid').max(191, 'Email maksimal 191 karakter'))

const newPasswordSchema = z.string().min(8, 'Password minimal 8 karakter').max(128, 'Password maksimal 128 karakter')

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: newPasswordSchema,
})

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Email atau nama wajib diisi').max(191, 'Email atau nama terlalu panjang'),
  password: z.string().min(1, 'Password wajib diisi').max(128, 'Password maksimal 128 karakter'),
})

export const updateProfileSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  currentPassword: z.string().max(128).optional(),
  newPassword: newPasswordSchema.optional(),
})
