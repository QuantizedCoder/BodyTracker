import Fastify, { type FastifyInstance } from 'fastify';
import fastifyCookie from '@fastify/cookie';
import { config } from './config.js';
import { registerErrorHandler } from './plugins/error-handler.plugin.js';
import { registerSameOriginGuard } from './plugins/same-origin.plugin.js';
import { registerAuth } from './plugins/auth.plugin.js';
import { registerRoutes } from './routes/index.js';

/**
 * Builds the Fastify app without binding a port — used by both the server
 * entrypoint and integration tests (via app.inject()).
 *
 * Pipeline: same-origin guard (mutations) → cookie parsing → attachUser →
 * route preHandlers (requireAuth/requireAdmin) → controller (Zod) → service.
 */
export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: config.logLevel },
    // Don't trust arbitrary X-Forwarded-For chains; the auth plugin reads
    // the specific headers our own proxy sets (X-Real-IP / CF-Connecting-IP).
    trustProxy: false,
  });

  await app.register(fastifyCookie);
  registerErrorHandler(app);
  registerSameOriginGuard(app);
  registerAuth(app);
  registerRoutes(app);

  return app;
}
