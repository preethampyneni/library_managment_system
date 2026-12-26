import { Router } from 'express';
import { exportHistoryCsv } from '../controllers/report.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/history.csv', authenticate, authorize('admin'), exportHistoryCsv);

export default router;
