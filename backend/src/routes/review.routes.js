import { Router } from 'express';
import { remove, update } from '../controllers/review.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { objectIdParamSchema, updateReviewSchema } from '../validators/review.validator.js';

const router = Router();

router.use(authenticate);

router.put(
  '/:id',
  authorize('student'),
  validate(objectIdParamSchema, 'params'),
  validate(updateReviewSchema),
  update
);

router.delete(
  '/:id',
  validate(objectIdParamSchema, 'params'),
  remove
);

export default router;
