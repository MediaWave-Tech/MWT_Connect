import { Router } from 'express';
import * as notificationController from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateObjectId } from '../middleware/validate.middleware.js';

const router = Router();

// Public cron endpoint (protected by CRON_SECRET when configured on Vercel)
router.get('/cron', (req, res, next) => {
  if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ success: false, message: 'Unauthorized cron invocation' });
  }
  return notificationController.syncNotifications(req, res, next);
});

router.use(requireAuth);

router.get('/', notificationController.listNotifications);
router.post('/sync', notificationController.syncNotifications);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch('/:id/read', validateObjectId(), notificationController.markAsRead);

export default router;
