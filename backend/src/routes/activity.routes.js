import { Router } from 'express';
import { list } from '../controllers/activity.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listActivityQuerySchema } from '../validators/activity.validator.js';

const router = Router();

router.get('/', authenticate, authorize('admin'), validate(listActivityQuerySchema, 'query'), list);

export default router;
