import { Router } from 'express';
import * as notificationController from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateObjectId } from '../middleware/validate.middleware.js';

const router = Router();

router.use(requireAuth);

router.get('/', notificationController.listNotifications);
router.post('/sync', notificationController.syncNotifications);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch('/:id/read', validateObjectId(), notificationController.markAsRead);

export default router;
