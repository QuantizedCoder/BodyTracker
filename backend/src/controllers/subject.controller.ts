import type { FastifyRequest, FastifyReply } from 'fastify';
import { subjectService } from '../services/subject.service.js';
import { subjectBodySchema } from '../schemas/subject.schema.js';
import { idParamSchema } from '../schemas/common.schema.js';
import { parseWith } from '../utils/validate.js';

export const subjectController = {
  async list(request: FastifyRequest, reply: FastifyReply) {
    return reply.send(await subjectService.listVisibleTo(request.user!));
  },

  async create(request: FastifyRequest, reply: FastifyReply) {
    const body = parseWith(subjectBodySchema, request.body);
    const subject = await subjectService.create(request.user!, body);
    return reply.status(201).send(subject);
  },

  async update(request: FastifyRequest, reply: FastifyReply) {
    const { id } = parseWith(idParamSchema, request.params);
    const body = parseWith(subjectBodySchema, request.body);
    return reply.send(await subjectService.update(request.user!, id, body));
  },

  async remove(request: FastifyRequest, reply: FastifyReply) {
    const { id } = parseWith(idParamSchema, request.params);
    return reply.send(await subjectService.remove(request.user!, id));
  },
};
