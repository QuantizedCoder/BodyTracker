import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authService } from '../services/auth.service.js';
import { UnauthorizedError, ForbiddenError } from '../utils/errors.js';

export const SESSION_COOKIE_NAME = 'session_token';

/**
 * Populates request.user (or leaves it null) from the session cookie on
 * every request. Doesn't reject anything itself — routes declare their
 * requirement via the requireAuth / requireAdmin preHandlers below.
 */
export function registerAuth(app: FastifyInstance): void {
  app.decorateRequest('user', null);
  app.addHook('preHandler', async (request) => {
    request.user = await authService.resolveSession(request.cookies[SESSION_COOKIE_NAME]);
  });
}

export async function requireAuth(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  if (!request.user) throw new UnauthorizedError();
}

export async function requireAdmin(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  if (!request.user) throw new UnauthorizedError();
  if (request.user.role !== 'admin') throw new ForbiddenError('admin only');
}

/** True client address behind the nginx proxy / Cloudflare Tunnel. Headers
 *  are spoofable by a direct LAN client, but the per-username rate-limit
 *  layer still applies regardless. */
export function clientIp(request: FastifyRequest): string {
  const cf = request.headers['cf-connecting-ip'];
  const real = request.headers['x-real-ip'];
  return (
    (Array.isArray(cf) ? cf[0] : cf) ??
    (Array.isArray(real) ? real[0] : real) ??
    request.ip ??
    'unknown'
  );
}
