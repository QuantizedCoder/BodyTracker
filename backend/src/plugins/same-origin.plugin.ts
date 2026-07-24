import type { FastifyInstance } from 'fastify';

/**
 * CSRF defense-in-depth on top of SameSite=Lax: a mutating request that
 * carries a browser Origin/Referer must come from our own host. Requests
 * without either header (curl, healthchecks) pass through — the session
 * cookie is what actually gates them.
 */
export function registerSameOriginGuard(app: FastifyInstance): void {
  app.addHook('onRequest', async (request, reply) => {
    if (request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS') {
      return;
    }
    const source = request.headers.origin ?? request.headers.referer;
    if (!source) return;

    let sourceHost: string;
    try {
      sourceHost = new URL(source).hostname;
    } catch {
      return reply.status(403).send({ error: 'invalid origin' });
    }
    const ownHost = String(request.headers.host ?? '').split(':')[0];
    if (!ownHost || sourceHost !== ownHost) {
      return reply.status(403).send({ error: 'cross-origin request rejected' });
    }
  });
}
