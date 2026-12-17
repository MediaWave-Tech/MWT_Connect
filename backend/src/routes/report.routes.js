import { Router } from 'express';
import * as reportController from '../controllers/report.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { reportExportQuerySchema, reportOverviewQuerySchema } from '../validators/report.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/overview', validate(reportOverviewQuerySchema, 'query'), reportController.getOverview);
router.get('/export', validate(reportExportQuerySchema, 'query'), reportController.exportReport);

export default router;
