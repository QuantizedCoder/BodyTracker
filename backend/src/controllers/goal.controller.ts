import type { FastifyRequest, FastifyReply } from 'fastify';
import { goalService } from '../services/goal.service.js';
import { goalBodySchema, goalParamsSchema } from '../schemas/goal.schema.js';
import { idParamSchema } from '../schemas/common.schema.js';
import { parseWith } from '../utils/validate.js';

export const goalController = {
  async list(request: FastifyRequest, reply: FastifyReply) {
    const { id } = parseWith(idParamSchema, request.params);
    return reply.send(await goalService.listForSubject(request.user!, id));
  },

  async upsert(request: FastifyRequest, reply: FastifyReply) {
    const { id, metricKey } = parseWith(goalParamsSchema, request.params);
    const body = parseWith(goalBodySchema, request.body ?? {});
    return reply.send(await goalService.upsert(request.user!, id, metricKey, body));
  },

  async remove(request: FastifyRequest, reply: FastifyReply) {
    const { id, metricKey } = parseWith(goalParamsSchema, request.params);
    await goalService.remove(request.user!, id, metricKey);
    return reply.status(204).send();
  },
};
