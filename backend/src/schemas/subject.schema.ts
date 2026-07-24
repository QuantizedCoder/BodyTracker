import { z } from 'zod';
import { isoDateSchema, sexSchema } from './common.schema.js';

export const subjectBodySchema = z.object({
  name: z.string().trim().min(1, 'name, sex, and birthDate are required'),
  sex: sexSchema,
  birthDate: isoDateSchema,
});

export type SubjectBody = z.infer<typeof subjectBodySchema>;
