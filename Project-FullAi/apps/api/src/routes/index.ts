import { Router } from 'express'
import motorcycleRoutes from './motorcycle.routes.js'
import serviceRoutes from './service.routes.js'
import maintenanceRoutes from './maintenance.routes.js'
import authRoutes from './auth.routes.js'
import { requireAuth } from '../middleware/auth.js'

const apiRouter = Router()

apiRouter.use('/auth', authRoutes)
apiRouter.use('/motorcycles', requireAuth, motorcycleRoutes)
apiRouter.use('/services', requireAuth, serviceRoutes)
apiRouter.use('/maintenance', requireAuth, maintenanceRoutes)

export default apiRouter
