import { Router } from 'express';
import { create, getOne, list, remove, update } from '../controllers/book.controller.js';
import { createForBook, listByBook } from '../controllers/review.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadCsv } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { importBooksFromCsv } from '../services/csv.service.js';
import { AppError } from '../utils/AppError.js';
import {
  createBookSchema,
  idParamSchema,
  listBooksQuerySchema,
  updateBookSchema,
} from '../validators/book.validator.js';
import { createReviewSchema, listReviewsQuerySchema } from '../validators/review.validator.js';

const router = Router();

router.use(authenticate);

// CSV import (registered before /:id routes)
router.post('/import', authorize('admin'), uploadCsv.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError('Please upload a CSV file using the "file" field.', 400);
    }
    const result = await importBooksFromCsv(req.file.path, req.user);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// Book catalog
router.get('/', validate(listBooksQuerySchema, 'query'), list);
router.get('/:id', validate(idParamSchema, 'params'), getOne);

// Book reviews (MongoDB)
router.get(
  '/:id/reviews',
  validate(idParamSchema, 'params'),
  validate(listReviewsQuerySchema, 'query'),
  listByBook
);
router.post(
  '/:id/reviews',
  authorize('student'),
  validate(idParamSchema, 'params'),
  validate(createReviewSchema),
  createForBook
);

// Admin book CRUD
router.post('/', authorize('admin'), validate(createBookSchema), create);
router.put(
  '/:id',
  authorize('admin'),
  validate(idParamSchema, 'params'),
  validate(updateBookSchema),
  update
);
router.delete('/:id', authorize('admin'), validate(idParamSchema, 'params'), remove);

export default router;
