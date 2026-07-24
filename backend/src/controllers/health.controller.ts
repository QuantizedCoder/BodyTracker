import type { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../database/client.js';

export const healthController = {
  async check(_request: FastifyRequest, reply: FastifyReply) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return reply.send({ ok: true });
    } catch (e) {
      // Detail stays in the server log only — this route is unauthenticated.
      console.error('[health] database check failed:', e instanceof Error ? e.message : e);
      return reply.status(503).send({ ok: false });
    }
  },
};
