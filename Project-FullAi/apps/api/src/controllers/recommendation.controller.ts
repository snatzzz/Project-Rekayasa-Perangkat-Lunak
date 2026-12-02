import type { Request, Response, NextFunction } from 'express'
import prisma from '../utils/prisma.js'
import { sendSuccess, sendError } from '../utils/response.js'
import { parseId } from '../utils/parseId.js'
import { recommendationSchema } from '../schemas/recommendation.schema.js'
import { getRecommendations } from '../services/recommendation.service.js'

export async function getMotorcycleRecommendation(req: Request, res: Response, next: NextFunction): Promise<void> {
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

    // Validate complaint length defensively before parsing or processing
    if (!req.body || typeof req.body.complaint !== 'string' || req.body.complaint.trim().length < 3) {
      sendError(res, 'Keluhan harus diisi minimal 3 karakter non-spasi', null, 400)
      return
    }

    if (req.body.complaint.trim().length > 500) {
      sendError(res, 'Keluhan tidak boleh melebihi 500 karakter', null, 400)
      return
    }

    const validated = recommendationSchema.parse(req.body)
    const result = getRecommendations(validated.complaint)

    sendSuccess(res, 'Rekomendasi awal berhasil diproses', {
      motorcycleId: motorcycle.id,
      motorcycleName: `${motorcycle.brand} ${motorcycle.model}`,
      complaint: validated.complaint,
      ...result,
    })
  } catch (err) {
    next(err)
  }
}
