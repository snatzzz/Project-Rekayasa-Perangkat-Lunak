import type { Request, Response, NextFunction } from 'express'
import type { MaintenanceSchedule } from '@prisma/client'
import prisma from '../utils/prisma.js'
import { sendSuccess, sendError } from '../utils/response.js'
import { parseId } from '../utils/parseId.js'
import { createServiceSchema, updateServiceSchema } from '../schemas/service.schema.js'

// Words shorter than this carry no meaning on their own ("a", "di"), so they never match by themselves.
const MIN_MATCH_WORD_LENGTH = 3

function typeWords(value: string): string[] {
  return value.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
}

// Exact (normalized) match, or every meaningful word of the shorter type appears in the longer one.
// Replaces two-way substring `includes`, where "a" matched "Ganti Oli".
function serviceTypeMatches(serviceType: string, scheduleType: string): boolean {
  const a = typeWords(serviceType)
  const b = typeWords(scheduleType)
  if (a.length > 0 && a.join(' ') === b.join(' ')) return true
  const [short, long] = a.length <= b.length ? [a, b] : [b, a]
  const meaningful = short.filter((w) => w.length >= MIN_MATCH_WORD_LENGTH)
  return meaningful.length > 0 && meaningful.every((w) => long.includes(w))
}

export async function getServices(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const motorcycleId = parseId(req.params.id)
    if (motorcycleId === null) {
      sendError(res, 'ID motor tidak valid', null, 400)
      return
    }

    const motorcycle = await prisma.motorcycle.findUnique({
      where: { id: motorcycleId },
    })

    if (!motorcycle) {
      sendError(res, 'Motor tidak ditemukan', null, 404)
      return
    }

    const services = await prisma.serviceHistory.findMany({
      where: { motorcycleId },
      orderBy: [{ serviceDate: 'desc' }, { id: 'desc' }],
    })

    sendSuccess(res, 'Riwayat servis berhasil diambil', services)
  } catch (err) {
    next(err)
  }
}

export async function createService(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const motorcycleId = parseId(req.params.id)
    if (motorcycleId === null) {
      sendError(res, 'ID motor tidak valid', null, 400)
      return
    }

    const validated = createServiceSchema.parse(req.body)

    const motorcycle = await prisma.motorcycle.findUnique({
      where: { id: motorcycleId },
    })

    if (!motorcycle) {
      sendError(res, 'Motor tidak ditemukan', null, 404)
      return
    }

    // Validate that service date is not in the future
    if (new Date(validated.serviceDate).getTime() > Date.now() + 60000) {
      sendError(res, 'Tanggal servis tidak boleh di masa depan', null, 400)
      return
    }

    // 1. Validate that service mileage is not lower than motorcycle currentMileage
    if (validated.mileage < motorcycle.currentMileage) {
      sendError(
        res,
        `Kilometer servis (${validated.mileage.toLocaleString()} KM) tidak boleh lebih rendah dari kilometer saat ini (${motorcycle.currentMileage.toLocaleString()} KM)`,
        null,
        400
      )
      return
    }

    // 2. Find the schedule this service resets (never roll a schedule back to an older/lower service)
    const schedules = await prisma.maintenanceSchedule.findMany({
      where: { motorcycleId },
    })
    const matchedSchedule = schedules.find(
      (schedule) =>
        serviceTypeMatches(validated.serviceType, schedule.maintenanceType) &&
        new Date(validated.serviceDate).getTime() >= new Date(schedule.lastServiceDate).getTime() &&
        validated.mileage >= schedule.lastServiceMileage
    )

    // 3. Write the service, the mileage bump and the schedule reset in one transaction so nothing is half-written
    const [service, ...rest] = await prisma.$transaction([
      prisma.serviceHistory.create({
        data: {
          motorcycleId,
          serviceType: validated.serviceType,
          serviceDate: validated.serviceDate,
          mileage: validated.mileage,
          cost: validated.cost,
          notes: validated.notes ?? null,
        },
      }),
      ...(validated.mileage > motorcycle.currentMileage
        ? [
            prisma.motorcycle.update({
              where: { id: motorcycleId },
              data: { currentMileage: validated.mileage },
            }),
            prisma.mileageRecord.create({
              data: {
                motorcycleId,
                mileage: validated.mileage,
                recordedAt: validated.serviceDate,
              },
            }),
          ]
        : []),
      ...(matchedSchedule
        ? [
            prisma.maintenanceSchedule.update({
              where: { id: matchedSchedule.id },
              data: {
                lastServiceMileage: validated.mileage,
                lastServiceDate: validated.serviceDate,
              },
            }),
          ]
        : []),
    ])
    const syncedSchedule = matchedSchedule ? (rest[rest.length - 1] as MaintenanceSchedule) : null

    sendSuccess(
      res,
      syncedSchedule
        ? `Riwayat servis berhasil dicatat dan jadwal "${syncedSchedule.maintenanceType}" telah diperbarui`
        : 'Riwayat servis berhasil dicatat',
      {
        service,
        syncedSchedule,
      },
      201
    )
  } catch (err) {
    next(err)
  }
}

export async function updateService(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseId(req.params.id)
    if (id === null) {
      sendError(res, 'ID riwayat servis tidak valid', null, 400)
      return
    }

    const validated = updateServiceSchema.parse(req.body)

    const existing = await prisma.serviceHistory.findUnique({
      where: { id },
      include: { motorcycle: true },
    })
    if (!existing) {
      sendError(res, 'Riwayat servis tidak ditemukan', null, 404)
      return
    }

    if (
      validated.serviceDate !== undefined &&
      new Date(validated.serviceDate).getTime() > Date.now() + 60000
    ) {
      sendError(res, 'Tanggal servis tidak boleh di masa depan', null, 400)
      return
    }

    const updated = await prisma.serviceHistory.update({
      where: { id },
      data: {
        ...(validated.serviceType !== undefined ? { serviceType: validated.serviceType } : {}),
        ...(validated.serviceDate !== undefined ? { serviceDate: validated.serviceDate } : {}),
        ...(validated.mileage !== undefined ? { mileage: validated.mileage } : {}),
        ...(validated.cost !== undefined ? { cost: validated.cost } : {}),
        ...(validated.notes !== undefined ? { notes: validated.notes } : {}),
      },
    })

    // If service mileage was updated and exceeds motorcycle currentMileage, sync motorcycle currentMileage
    if (validated.mileage !== undefined && validated.mileage > existing.motorcycle.currentMileage) {
      await prisma.motorcycle.update({
        where: { id: existing.motorcycleId },
        data: { currentMileage: validated.mileage },
      })
    }

    // Keep the matching maintenance schedule in sync, like createService does. Only touch a schedule
    // that was synced from this service or that this service is now at least as recent as (by km),
    // so editing an old service never rolls a schedule back.
    if (validated.mileage !== undefined || validated.serviceDate !== undefined || validated.serviceType !== undefined) {
      const schedules = await prisma.maintenanceSchedule.findMany({
        where: { motorcycleId: existing.motorcycleId },
      })

      for (const schedule of schedules) {
        const typeMatches = serviceTypeMatches(updated.serviceType, schedule.maintenanceType)
        const isSourceOrNewer =
          schedule.lastServiceMileage === existing.mileage || updated.mileage >= schedule.lastServiceMileage

        if (typeMatches && isSourceOrNewer) {
          await prisma.maintenanceSchedule.update({
            where: { id: schedule.id },
            data: {
              lastServiceMileage: updated.mileage,
              lastServiceDate: updated.serviceDate,
            },
          })
          break // Match first corresponding schedule
        }
      }
    }

    sendSuccess(res, 'Riwayat servis berhasil diperbarui', updated)
  } catch (err) {
    next(err)
  }
}

export async function deleteService(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseId(req.params.id)
    if (id === null) {
      sendError(res, 'ID riwayat servis tidak valid', null, 400)
      return
    }

    const existing = await prisma.serviceHistory.findUnique({
      where: { id },
      include: { motorcycle: true },
    })
    if (!existing) {
      sendError(res, 'Riwayat servis tidak ditemukan', null, 404)
      return
    }

    await prisma.serviceHistory.delete({ where: { id } })
    sendSuccess(res, 'Riwayat servis berhasil dihapus', { id })
  } catch (err) {
    next(err)
  }
}
