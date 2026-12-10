import type { Request, Response, NextFunction } from 'express'
import { Prisma } from '@prisma/client'
import prisma from '../utils/prisma.js'
import { sendSuccess, sendError } from '../utils/response.js'
import { hashPassword, verifyPassword } from '../utils/password.js'
import { createSession } from '../utils/session.js'
import { loginSchema, registerSchema, updateProfileSchema } from '../schemas/auth.schema.js'

const toPublicUser = (user: { id: number; name: string; email: string }) => ({
  id: user.id,
  name: user.name,
  email: user.email,
})

// Returns the message for a name or email already used by another account, or null
async function findDuplicate(nameKey: string, email: string, ownId?: number): Promise<string | null> {
  const others = await prisma.user.findMany({
    where: { OR: [{ nameKey }, { email }], ...(ownId ? { NOT: { id: ownId } } : {}) },
    select: { nameKey: true, email: true },
  })
  const nameTaken = others.some((u) => u.nameKey === nameKey)
  const emailTaken = others.some((u) => u.email === email)
  if (nameTaken && emailTaken) return 'Nama dan email sudah dipakai akun lain'
  if (nameTaken) return 'Nama sudah dipakai akun lain'
  if (emailTaken) return 'Email sudah terdaftar'
  return null
}

// Two requests can pass findDuplicate at the same time; the unique index stops the second one
const isUniqueViolation = (err: unknown) => err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002'

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, email, password } = registerSchema.parse(req.body)
    const nameKey = name.toLowerCase()

    const duplicate = await findDuplicate(nameKey, email)
    if (duplicate) {
      sendError(res, duplicate, null, 409)
      return
    }

    const passwordHash = await hashPassword(password)
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({ data: { name, nameKey, email, passwordHash } })
      // The first account takes over the motorcycles recorded before login existed
      if ((await tx.user.count()) === 1) {
        await tx.motorcycle.updateMany({ where: { userId: null }, data: { userId: created.id } })
      }
      return created
    })

    const token = await createSession(user.id)
    sendSuccess(res, 'Registrasi berhasil', { token, user: toPublicUser(user) }, 201)
  } catch (err) {
    if (isUniqueViolation(err)) {
      sendError(res, 'Nama atau email sudah dipakai', null, 409)
      return
    }
    next(err)
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { identifier, password } = loginSchema.parse(req.body)
    const key = identifier.replace(/\s+/g, ' ').toLowerCase()

    const user = await prisma.user.findUnique({ where: key.includes('@') ? { email: key } : { nameKey: key } })
    // One message for both cases: it does not say whether the account exists
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      sendError(res, 'Email/nama atau password salah', null, 401)
      return
    }

    const token = await createSession(user.id)
    sendSuccess(res, 'Login berhasil', { token, user: toPublicUser(user) })
  } catch (err) {
    next(err)
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await prisma.session.deleteMany({ where: { tokenHash: req.tokenHash } })
    sendSuccess(res, 'Logout berhasil', null)
  } catch (err) {
    next(err)
  }
}

export async function getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } })
    if (!user) {
      sendError(res, 'Akun tidak ditemukan', null, 404)
      return
    }
    sendSuccess(res, 'Profil berhasil diambil', toPublicUser(user))
  } catch (err) {
    next(err)
  }
}

export async function updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, email, currentPassword, newPassword } = updateProfileSchema.parse(req.body)
    const nameKey = name.toLowerCase()

    const user = await prisma.user.findUnique({ where: { id: req.userId } })
    if (!user) {
      sendError(res, 'Akun tidak ditemukan', null, 404)
      return
    }

    // Changing the email or password needs the current password, so an open session is not enough
    if (newPassword || email !== user.email) {
      // 400, not 401: the session is still valid and the web app must not log the user out
      if (!currentPassword || !(await verifyPassword(currentPassword, user.passwordHash))) {
        sendError(res, 'Password saat ini salah atau belum diisi', null, 400)
        return
      }
    }

    const duplicate = await findDuplicate(nameKey, email, user.id)
    if (duplicate) {
      sendError(res, duplicate, null, 409)
      return
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { name, nameKey, email, ...(newPassword ? { passwordHash: await hashPassword(newPassword) } : {}) },
    })

    // A new password signs out every other device
    if (newPassword) {
      await prisma.session.deleteMany({ where: { userId: user.id, NOT: { tokenHash: req.tokenHash } } })
    }

    sendSuccess(res, 'Profil berhasil diperbarui', toPublicUser(updated))
  } catch (err) {
    if (isUniqueViolation(err)) {
      sendError(res, 'Nama atau email sudah dipakai', null, 409)
      return
    }
    next(err)
  }
}
