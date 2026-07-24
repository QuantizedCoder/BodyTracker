import type { z } from 'zod';
import { BadRequestError } from './errors.js';

/** Parses with Zod, converting the first issue into a 400 with a stable message. */
export function parseWith<Schema extends z.ZodTypeAny>(
  schema: Schema,
  data: unknown,
): z.infer<Schema> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new BadRequestError(result.error.issues[0]?.message ?? 'invalid request');
  }
  return result.data;
}
