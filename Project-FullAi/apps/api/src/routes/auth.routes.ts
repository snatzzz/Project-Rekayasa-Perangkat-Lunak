import { Router } from 'express'
import { register, login, logout, getProfile, updateProfile } from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

router.post('/register', register)
router.post('/login', login)
router.post('/logout', requireAuth, logout)
router.get('/me', requireAuth, getProfile)
router.put('/me', requireAuth, updateProfile)

export default router
