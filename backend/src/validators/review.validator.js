import { z } from 'zod';

export const createReviewSchema = z.object({
  rating: z.coerce
    .number()
    .int('Rating must be a whole number')
    .min(1, 'Rating must be between 1 and 5')
    .max(5, 'Rating must be between 1 and 5'),
  comment: z
    .string()
    .trim()
    .min(2, 'Comment must be at least 2 characters')
    .max(1000, 'Comment cannot exceed 1000 characters'),
});

export const updateReviewSchema = z
  .object({
    rating: z.coerce
      .number()
      .int('Rating must be a whole number')
      .min(1, 'Rating must be between 1 and 5')
      .max(5, 'Rating must be between 1 and 5')
      .optional(),
    comment: z
      .string()
      .trim()
      .min(2, 'Comment must be at least 2 characters')
      .max(1000, 'Comment cannot exceed 1000 characters')
      .optional(),
  })
  .refine((data) => data.rating !== undefined || data.comment !== undefined, {
    message: 'Provide rating or comment to update.',
  });

export const listReviewsQuerySchema = z.object({
  rating: z.coerce.number().int().min(1).max(5).optional(),
  sort: z.enum(['createdAt', 'rating']).optional().default('createdAt'),
  order: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});

export const objectIdParamSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid review ID'),
});
