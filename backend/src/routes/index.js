import { Router } from 'express';
import { getDBStatus } from '../config/db.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { toISTDateString } from '../utils/dateIST.js';
import activityLogRoutes from './activityLog.routes.js';
import authRoutes from './auth.routes.js';
import clientRoutes from './client.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import domainRoutes from './domain.routes.js';
import internRoutes from './intern.routes.js';
import notificationRoutes from './notification.routes.js';
import projectRoutes from './project.routes.js';
import reportRoutes from './report.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  return ApiResponse.success(res, {
    message: 'MWT Connect API is healthy',
    data: {
      service: 'mwt-connect-api',
      database: getDBStatus(),
      timezone: 'Asia/Kolkata',
      currentDateIST: toISTDateString(),
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/domains', domainRoutes);
router.use('/interns', internRoutes);
router.use('/clients', clientRoutes);
router.use('/projects', projectRoutes);
router.use('/notifications', notificationRoutes);
router.use('/reports', reportRoutes);
router.use('/activity-logs', activityLogRoutes);

export default router;
