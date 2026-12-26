import { Router } from 'express';
import {
  approve,
  create,
  listAll,
  myRequests,
  reject,
  returnLoan,
} from '../controllers/request.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/book.validator.js';
import { createRequestSchema, listRequestsQuerySchema } from '../validators/request.validator.js';

const router = Router();

router.use(authenticate);

// Student endpoints
router.post('/', authorize('student'), validate(createRequestSchema), create);
router.get('/my', authorize('student'), myRequests);
router.patch('/:id/return', authorize('student'), validate(idParamSchema, 'params'), returnLoan);

// Admin endpoints
router.get('/', authorize('admin'), validate(listRequestsQuerySchema, 'query'), listAll);
router.patch('/:id/approve', authorize('admin'), validate(idParamSchema, 'params'), approve);
router.patch('/:id/reject', authorize('admin'), validate(idParamSchema, 'params'), reject);

export default router;
