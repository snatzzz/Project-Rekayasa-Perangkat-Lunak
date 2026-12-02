import type { Request, Response, NextFunction } from 'express'
import prisma from '../utils/prisma.js'
import { sendSuccess, sendError } from '../utils/response.js'
import { parseId } from '../utils/parseId.js'
import { createMileageSchema } from '../schemas/mileage.schema.js'

export async function getMileageRecords(req: Request, res: Response, next: NextFunction): Promise<void> {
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

    const records = await prisma.mileageRecord.findMany({
      where: { motorcycleId },
      orderBy: [{ recordedAt: 'desc' }, { id: 'desc' }],
    })

    sendSuccess(res, 'Riwayat kilometer berhasil diambil', {
      currentMileage: motorcycle.currentMileage,
      records,
    })
  } catch (err) {
    next(err)
  }
}

export async function addMileageRecord(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const motorcycleId = parseId(req.params.id)
    if (motorcycleId === null) {
      sendError(res, 'ID motor tidak valid', null, 400)
      return
    }

    const validated = createMileageSchema.parse(req.body)

    const motorcycle = await prisma.motorcycle.findUnique({
      where: { id: motorcycleId },
    })

    if (!motorcycle) {
      sendError(res, 'Motor tidak ditemukan', null, 404)
      return
    }

    if (validated.mileage < motorcycle.currentMileage) {
      sendError(
        res,
        `Kilometer baru (${validated.mileage.toLocaleString()} KM) tidak boleh lebih rendah dari kilometer saat ini (${motorcycle.currentMileage.toLocaleString()} KM)`,
        null,
        400
      )
      return
    }

    // If user provided recordedAt, validate that it is not in the future
    const recordDate = validated.recordedAt || new Date()
    if (recordDate.getTime() > Date.now() + 60000) {
      sendError(res, 'Tanggal pencatatan kilometer tidak boleh di masa depan', null, 400)
      return
    }

    // Transaction: raise currentMileage only if it is still not above the new reading (a concurrent
    // request may have raised it since the check above), then create the record
    const record = await prisma.$transaction(async (tx) => {
      const { count } = await tx.motorcycle.updateMany({
        where: { id: motorcycleId, currentMileage: { lte: validated.mileage } },
        data: { currentMileage: validated.mileage },
      })
      if (count === 0) return null
      return tx.mileageRecord.create({
        data: {
          motorcycleId,
          mileage: validated.mileage,
          recordedAt: recordDate,
        },
      })
    })

    if (!record) {
      sendError(res, 'Kilometer motor telah berubah dan kini lebih tinggi, muat ulang data lalu coba lagi', null, 409)
      return
    }

    sendSuccess(
      res,
      'Kilometer berhasil dicatat dan diperbarui',
      {
        record,
        currentMileage: validated.mileage,
      },
      201
    )
  } catch (err) {
    next(err)
  }
}
