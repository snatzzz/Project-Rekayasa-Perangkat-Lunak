import { Router } from 'express'
import { ownSchedule } from '../middleware/ownership.js'
import { updateMaintenanceSchedule, deleteMaintenanceSchedule } from '../controllers/maintenance.controller.js'

const router = Router()

// Every :id below must belong to the logged-in user
router.param('id', ownSchedule)

router.put('/:id', updateMaintenanceSchedule)
router.delete('/:id', deleteMaintenanceSchedule)

export default router
