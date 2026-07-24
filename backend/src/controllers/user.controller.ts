import type { FastifyRequest, FastifyReply } from 'fastify';
import { userService } from '../services/user.service.js';
import {
  createUserBodySchema,
  updateUserBodySchema,
  resetPasswordBodySchema,
} from '../schemas/user.schema.js';
import { idParamSchema } from '../schemas/common.schema.js';
import { parseWith } from '../utils/validate.js';

export const userController = {
  async list(_request: FastifyRequest, reply: FastifyReply) {
    return reply.send(await userService.list());
  },

  async create(request: FastifyRequest, reply: FastifyReply) {
    const body = parseWith(createUserBodySchema, request.body);
    const user = await userService.create(request.user!, body);
    return reply.status(201).send(user);
  },

  async update(request: FastifyRequest, reply: FastifyReply) {
    const { id } = parseWith(idParamSchema, request.params);
    const body = parseWith(updateUserBodySchema, request.body);
    return reply.send(await userService.update(request.user!, id, body));
  },

  async resetPassword(request: FastifyRequest, reply: FastifyReply) {
    const { id } = parseWith(idParamSchema, request.params);
    const { password } = parseWith(resetPasswordBodySchema, request.body);
    await userService.resetPassword(request.user!, id, password);
    return reply.status(204).send();
  },

  async remove(request: FastifyRequest, reply: FastifyReply) {
    const { id } = parseWith(idParamSchema, request.params);
    await userService.remove(request.user!, id);
    return reply.status(204).send();
  },
};
