import { z } from 'zod';

export const createRequestSchema = z.object({
  book_id: z.coerce.number().int().positive('Valid book_id is required'),
});

export const listRequestsQuerySchema = z.object({
  status: z
    .enum(['pending', 'approved', 'rejected', 'returned', ''])
    .optional()
    .default(''),
  overdue: z
    .enum(['true', 'false', ''])
    .optional()
    .default(''),
  search: z.string().trim().optional().default(''),
});
