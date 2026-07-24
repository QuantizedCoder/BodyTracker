import type { FastifyRequest, FastifyReply } from 'fastify';
import { config } from '../config.js';
import { authService } from '../services/auth.service.js';
import { loginBodySchema } from '../schemas/auth.schema.js';
import { parseWith } from '../utils/validate.js';
import { SESSION_COOKIE_NAME, clientIp } from '../plugins/auth.plugin.js';

const COOKIE_OPTIONS = {
  path: '/',
  httpOnly: true,
  sameSite: 'lax',
  secure: config.cookieSecure,
} as const;

export const authController = {
  async login(request: FastifyRequest, reply: FastifyReply) {
    const { username, password } = parseWith(loginBodySchema, request.body);
    const { user, token } = await authService.login(username, password, clientIp(request));
    reply.setCookie(SESSION_COOKIE_NAME, token, {
      ...COOKIE_OPTIONS,
      maxAge: Math.floor(config.sessionTtlMs / 1000),
    });
    return reply.send({ username: user.username, role: user.role, subjectId: user.subjectId });
  },

  async logout(request: FastifyRequest, reply: FastifyReply) {
    await authService.logout(request.cookies[SESSION_COOKIE_NAME]);
    reply.clearCookie(SESSION_COOKIE_NAME, COOKIE_OPTIONS);
    return reply.status(204).send();
  },

  async me(request: FastifyRequest, reply: FastifyReply) {
    const user = request.user!;
    return reply.send({ username: user.username, role: user.role, subjectId: user.subjectId });
  },
};
