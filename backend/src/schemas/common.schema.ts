import { z } from 'zod';
import { isValidIsoDate } from '../utils/dates.js';

export const isoDateSchema = z
  .string()
  .refine(isValidIsoDate, { message: 'invalid date' });

export const sexSchema = z.enum(['M', 'F'], {
  errorMap: () => ({ message: 'sex must be M or F' }),
});

export const roleSchema = z.enum(['admin', 'user'], {
  errorMap: () => ({ message: 'role must be admin or user' }),
});

export const idParamSchema = z.object({ id: z.string().min(1) });

export const sessionParamsSchema = z.object({
  id: z.string().min(1),
  date: isoDateSchema,
});
