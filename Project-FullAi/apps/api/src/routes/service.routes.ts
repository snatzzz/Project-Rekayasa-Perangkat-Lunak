import { Router } from 'express'
import { ownService } from '../middleware/ownership.js'
import { updateService, deleteService } from '../controllers/service.controller.js'

const router = Router()

// Every :id below must belong to the logged-in user
router.param('id', ownService)

router.put('/:id', updateService)
router.delete('/:id', deleteService)

export default router
