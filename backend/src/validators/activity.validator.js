import { z } from 'zod';

export const listActivityQuerySchema = z.object({
  action: z.string().trim().optional().default(''),
  role: z.enum(['student', 'admin', '']).optional().default(''),
  search: z.string().trim().optional().default(''),
  sort: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});
