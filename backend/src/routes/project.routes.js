import { Router } from 'express';
import * as projectController from '../controllers/project.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate, validateObjectId } from '../middleware/validate.middleware.js';
import {
  adjustCostSchema,
  createProjectSchema,
  recordPaymentSchema,
  updateProjectSchema,
  updateProjectStatusSchema,
} from '../validators/project.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', projectController.listProjects);
router.get('/:id', validateObjectId(), projectController.getProject);
router.post('/', validate(createProjectSchema), projectController.createProject);
router.put('/:id', validateObjectId(), validate(updateProjectSchema), projectController.updateProject);
router.patch(
  '/:id/status',
  validateObjectId(),
  validate(updateProjectStatusSchema),
  projectController.updateStatus
);
router.post(
  '/:id/payments',
  validateObjectId(),
  validate(recordPaymentSchema),
  projectController.recordPayment
);
router.patch(
  '/:id/adjust-cost',
  validateObjectId(),
  validate(adjustCostSchema),
  projectController.adjustCost
);
router.delete('/:id', validateObjectId(), projectController.deleteProject);

export default router;
