import { z } from 'zod';

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive('Invalid ID parameter'),
});

export const listBooksQuerySchema = z.object({
  search: z.string().trim().optional().default(''),
  available: z
    .enum(['true', 'false', ''])
    .optional()
    .default(''),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(12),
});

export const createBookSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  author: z.string().trim().min(1, 'Author is required').max(150),
  isbn: z.string().trim().min(5, 'ISBN must be at least 5 characters').max(40),
  category: z.string().trim().min(1, 'Category is required').max(100),
  total_copies: z.coerce
    .number()
    .int('Total copies must be a whole number')
    .min(0, 'Total copies cannot be negative')
    .max(10000),
});

export const updateBookSchema = z
  .object({
    title: z.string().trim().min(1, 'Title cannot be empty').max(200).optional(),
    author: z.string().trim().min(1, 'Author cannot be empty').max(150).optional(),
    isbn: z.string().trim().min(5, 'ISBN must be at least 5 characters').max(40).optional(),
    category: z.string().trim().min(1, 'Category cannot be empty').max(100).optional(),
    total_copies: z.coerce
      .number()
      .int('Total copies must be a whole number')
      .min(0, 'Total copies cannot be negative')
      .max(10000)
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update.',
  });
