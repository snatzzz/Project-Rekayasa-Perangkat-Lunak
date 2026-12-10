import type { Request, Response, NextFunction } from 'express'
import prisma from '../utils/prisma.js'
import { sendError } from '../utils/response.js'
import { parseId } from '../utils/parseId.js'

// Another user's record answers 404, the same as a missing one, so ids cannot be probed
function ownedBy(find: (id: number, userId: number) => Promise<unknown>, notFound: string) {
  return async (req: Request, res: Response, next: NextFunction, value: string): Promise<void> => {
    try {
      const id = parseId(value)
      // A malformed id is left to the controller, which answers 400
      if (id !== null && !(await find(id, req.userId as number))) {
        sendError(res, notFound, null, 404)
        return
      }
      next()
    } catch (err) {
      next(err)
    }
  }
}

export const ownMotorcycle = ownedBy(
  (id, userId) => prisma.motorcycle.findFirst({ where: { id, userId }, select: { id: true } }),
  'Motor tidak ditemukan'
)

export const ownService = ownedBy(
  (id, userId) => prisma.serviceHistory.findFirst({ where: { id, motorcycle: { userId } }, select: { id: true } }),
  'Riwayat servis tidak ditemukan'
)

export const ownSchedule = ownedBy(
  (id, userId) => prisma.maintenanceSchedule.findFirst({ where: { id, motorcycle: { userId } }, select: { id: true } }),
  'Jadwal maintenance tidak ditemukan'
)
