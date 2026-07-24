import type { FastifyInstance } from 'fastify';
import { userController } from '../controllers/user.controller.js';
import { subjectController } from '../controllers/subject.controller.js';
import { auditController } from '../controllers/audit.controller.js';
import { requireAdmin } from '../plugins/auth.plugin.js';

export function registerAdminRoutes(app: FastifyInstance): void {
  const adminOnly = { preHandler: requireAdmin };

  app.get('/admin/audit', adminOnly, auditController.list);

  app.get('/admin/users', adminOnly, userController.list);
  app.post('/admin/users', adminOnly, userController.create);
  app.put('/admin/users/:id/password', adminOnly, userController.resetPassword);
  app.put('/admin/users/:id', adminOnly, userController.update);
  app.delete('/admin/users/:id', adminOnly, userController.remove);

  app.post('/admin/subjects', adminOnly, subjectController.create);
  app.put('/admin/subjects/:id', adminOnly, subjectController.update);
  app.delete('/admin/subjects/:id', adminOnly, subjectController.remove);
}
