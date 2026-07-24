import type { FastifyInstance } from 'fastify';
import { AppError, TooManyRequestsError } from '../utils/errors.js';

/**
 * Central error mapping: typed AppErrors become consistent `{ error }` JSON
 * with their status code; anything unexpected is logged with the request id
 * and returned as a generic 500 (no internal detail leaks to clients).
 */
export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
    if (error instanceof TooManyRequestsError) {
      reply.header('Retry-After', String(error.retryAfterSeconds));
      return reply.status(error.statusCode).send({ error: error.message });
    }
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({ error: error.message });
    }
    // Fastify raises these itself for malformed JSON bodies etc.
    if (typeof error.statusCode === 'number' && error.statusCode < 500) {
      return reply.status(error.statusCode).send({ error: 'invalid request' });
    }
    request.log.error(error);
    return reply.status(500).send({ error: 'internal error' });
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.status(404).send({ error: 'not found' });
  });
}
