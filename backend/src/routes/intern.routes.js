import { Router } from 'express';
import * as internController from '../controllers/intern.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate, validateObjectId } from '../middleware/validate.middleware.js';
import { createInternSchema, updateInternSchema } from '../validators/intern.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/filters', internController.getFilterOptions);
router.get('/export', internController.exportInterns);
router.get('/', internController.listInterns);
router.get('/:id', validateObjectId(), internController.getIntern);
router.post('/', validate(createInternSchema), internController.createIntern);
router.put('/:id', validateObjectId(), validate(updateInternSchema), internController.updateIntern);
router.delete('/:id', validateObjectId(), internController.deleteIntern);

export default router;
