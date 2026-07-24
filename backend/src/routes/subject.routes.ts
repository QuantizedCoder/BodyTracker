import type { FastifyInstance } from 'fastify';
import { subjectController } from '../controllers/subject.controller.js';
import { measurementController } from '../controllers/measurement.controller.js';
import { goalController } from '../controllers/goal.controller.js';
import { requireAuth, requireAdmin } from '../plugins/auth.plugin.js';

export function registerSubjectRoutes(app: FastifyInstance): void {
  app.get('/subjects', { preHandler: requireAuth }, subjectController.list);
  app.get('/subjects/:id/sessions', { preHandler: requireAuth }, measurementController.list);
  app.get('/subjects/:id/sessions/export', { preHandler: requireAuth }, measurementController.export);
  // Writes are admin-only: regular users have view-only access.
  app.put('/subjects/:id/sessions/:date', { preHandler: requireAdmin }, measurementController.upsert);
  app.patch('/subjects/:id/sessions/:date', { preHandler: requireAdmin }, measurementController.patch);
  app.delete('/subjects/:id/sessions/:date', { preHandler: requireAdmin }, measurementController.remove);
  app.post('/subjects/:id/sessions/import', { preHandler: requireAdmin }, measurementController.import);

  // Per-metric goal targets.
  app.get('/subjects/:id/goals', { preHandler: requireAuth }, goalController.list);
  app.put('/subjects/:id/goals/:metricKey', { preHandler: requireAdmin }, goalController.upsert);
  app.delete('/subjects/:id/goals/:metricKey', { preHandler: requireAdmin }, goalController.remove);
}
