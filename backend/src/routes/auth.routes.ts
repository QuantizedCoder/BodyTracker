import type { FastifyInstance } from 'fastify';
import { authController } from '../controllers/auth.controller.js';
import { requireAuth } from '../plugins/auth.plugin.js';

export function registerAuthRoutes(app: FastifyInstance): void {
  app.post('/auth/login', authController.login);
  app.post('/auth/logout', authController.logout);
  app.get('/auth/me', { preHandler: requireAuth }, authController.me);
}
