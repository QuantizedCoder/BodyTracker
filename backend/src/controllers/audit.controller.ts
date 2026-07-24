import type { FastifyRequest, FastifyReply } from 'fastify';
import { auditRepository } from '../repositories/audit.repository.js';
import { auditQuerySchema } from '../schemas/audit.schema.js';
import { parseWith } from '../utils/validate.js';

export const auditController = {
  /** Read-only listing for the admin activity panel. */
  async list(request: FastifyRequest, reply: FastifyReply) {
    const query = parseWith(auditQuerySchema, request.query ?? {});
    return reply.send(await auditRepository.list(query));
  },
};
