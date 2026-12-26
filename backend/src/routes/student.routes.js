import { Router } from 'express';
import { listStudents, removeStudent } from '../controllers/dashboard.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/book.validator.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/', listStudents);
router.delete('/:id', validate(idParamSchema, 'params'), removeStudent);

export default router;
