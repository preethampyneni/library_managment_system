import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z
    .string()
    .trim()
    .email('Please provide a valid email address')
    .transform((val) => val.toLowerCase()),
  student_id: z
    .string()
    .trim()
    .min(2, 'Student ID must be at least 2 characters')
    .max(50),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
});

export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email('Please provide a valid email address')
      .transform((val) => val.toLowerCase())
      .optional(),
    username: z.string().trim().min(1, 'Username is required').optional(),
    password: z.string().min(1, 'Password is required'),
  })
  .refine((data) => Boolean(data.email) !== Boolean(data.username), {
    message: 'Provide either email (student) or username (admin), not both.',
  });
