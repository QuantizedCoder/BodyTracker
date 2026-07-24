import { z } from 'zod';

export const loginBodySchema = z.object(
  {
    username: z.string({ required_error: 'username and password required' }).min(1, 'username and password required'),
    password: z.string({ required_error: 'username and password required' }).min(1, 'username and password required'),
  },
  { invalid_type_error: 'username and password required', required_error: 'username and password required' },
);

export type LoginBody = z.infer<typeof loginBodySchema>;
