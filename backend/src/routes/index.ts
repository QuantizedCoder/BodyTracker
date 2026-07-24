import type { FastifyInstance } from 'fastify';
import { healthController } from '../controllers/health.controller.js';
import { registerAuthRoutes } from './auth.routes.js';
import { registerSubjectRoutes } from './subject.routes.js';
import { registerAdminRoutes } from './admin.routes.js';

export function registerRoutes(app: FastifyInstance): void {
  app.get('/health', healthController.check);
  registerAuthRoutes(app);
  registerSubjectRoutes(app);
  registerAdminRoutes(app);
}
