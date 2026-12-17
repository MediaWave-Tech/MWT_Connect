import { Router } from 'express';
import * as clientController from '../controllers/client.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate, validateObjectId } from '../middleware/validate.middleware.js';
import { createClientSchema, updateClientSchema } from '../validators/client.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/export', clientController.exportClients);
router.get('/', clientController.listClients);
router.get('/:id', validateObjectId(), clientController.getClient);
router.post('/', validate(createClientSchema), clientController.createClient);
router.put('/:id', validateObjectId(), validate(updateClientSchema), clientController.updateClient);
router.delete('/:id', validateObjectId(), clientController.deleteClient);

export default router;
