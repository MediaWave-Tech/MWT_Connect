import { Router } from 'express';
import * as activityLogController from '../controllers/activityLog.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.use(requireAuth);
router.get('/', activityLogController.listActivityLogs);

export default router;
