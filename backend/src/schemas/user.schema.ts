import { z } from 'zod';
import { roleSchema } from './common.schema.js';

export const createUserBodySchema = z
  .object({
    username: z.string().trim().min(1, 'username, password, and role are required'),
    password: z.string().min(1, 'username, password, and role are required'),
    role: roleSchema,
    subjectId: z.string().min(1).optional(),
  })
  .superRefine((body, ctx) => {
    // The admin panel only ever creates 'user' accounts — the sole admin
    // account is bootstrapped from ADMIN_USERNAME/ADMIN_PASSWORD instead.
    if (body.role === 'admin') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'admin accounts are managed via environment configuration, not the admin panel',
      });
    }
    if (body.role === 'user' && !body.subjectId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'subjectId is required for role=user' });
    }
  });

export const updateUserBodySchema = z
  .object({
    username: z.string().trim().min(1, 'username and role are required'),
    role: roleSchema,
    subjectId: z.string().min(1).optional(),
  })
  .superRefine((body, ctx) => {
    if (body.role === 'user' && !body.subjectId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'subjectId is required for role=user' });
    }
  });

export const resetPasswordBodySchema = z.object({
  password: z.string({ required_error: 'password required' }).min(1, 'password required'),
});

export type CreateUserBody = z.infer<typeof createUserBodySchema>;
export type UpdateUserBody = z.infer<typeof updateUserBodySchema>;
