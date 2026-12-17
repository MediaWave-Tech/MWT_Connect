import { Router } from 'express';
import * as domainController from '../controllers/domain.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate, validateObjectId } from '../middleware/validate.middleware.js';
import { createDomainSchema, updateDomainSchema } from '../validators/domain.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', domainController.listDomains);
router.post('/', validate(createDomainSchema), domainController.createDomain);
router.put('/:id', validateObjectId(), validate(updateDomainSchema), domainController.updateDomain);
router.patch('/:id/toggle', validateObjectId(), domainController.toggleDomain);
router.delete('/:id', validateObjectId(), domainController.deleteDomain);

export default router;
