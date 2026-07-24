import { z } from 'zod';
import { isoDateSchema } from './common.schema.js';

/** Filters for the read-only audit-log listing (admin panel). */
export const auditQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
  // Action prefix, e.g. "user" matches user.create / user.update / …
  action: z
    .string()
    .trim()
    .max(60)
    .regex(/^[a-z._-]*$/i, { message: 'invalid action filter' })
    .optional(),
  actor: z.string().trim().max(100).optional(),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
});

export type AuditQuery = z.infer<typeof auditQuerySchema>;
