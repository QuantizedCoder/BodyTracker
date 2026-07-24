import type { FastifyRequest, FastifyReply } from 'fastify';
import { measurementService } from '../services/measurement.service.js';
import {
  exportQuerySchema,
  importBodySchema,
  sessionBodySchema,
  sessionPatchSchema,
} from '../schemas/session.schema.js';
import { idParamSchema, sessionParamsSchema } from '../schemas/common.schema.js';
import { parseWith } from '../utils/validate.js';
import { sessionsToCsv } from '../utils/session-csv.js';
import { toIsoDate } from '../utils/dates.js';

export const measurementController = {
  async list(request: FastifyRequest, reply: FastifyReply) {
    const { id } = parseWith(idParamSchema, request.params);
    return reply.send(await measurementService.listForSubject(request.user!, id));
  },

  async upsert(request: FastifyRequest, reply: FastifyReply) {
    const { id, date } = parseWith(sessionParamsSchema, request.params);
    const body = parseWith(sessionBodySchema, request.body ?? {});
    return reply.send(await measurementService.upsert(request.user!, id, date, body));
  },

  /** Download all sessions for a subject as CSV or JSON (backup/export). */
  async export(request: FastifyRequest, reply: FastifyReply) {
    const { id } = parseWith(idParamSchema, request.params);
    const { format } = parseWith(exportQuerySchema, request.query ?? {});
    const sessions = await measurementService.listForSubject(request.user!, id);
    const filename = `${id}-sessions-${toIsoDate(new Date())}.${format}`;
    reply.header('Content-Disposition', `attachment; filename="${filename}"`);
    if (format === 'csv') {
      return reply.type('text/csv; charset=utf-8').send(sessionsToCsv(sessions));
    }
    return reply.send(sessions);
  },

  async patch(request: FastifyRequest, reply: FastifyReply) {
    const { id, date } = parseWith(sessionParamsSchema, request.params);
    const body = parseWith(sessionPatchSchema, request.body ?? {});
    return reply.send(await measurementService.patch(request.user!, id, date, body));
  },

  async import(request: FastifyRequest, reply: FastifyReply) {
    const { id } = parseWith(idParamSchema, request.params);
    const { sessions } = parseWith(importBodySchema, request.body ?? {});
    return reply.send(await measurementService.import(request.user!, id, sessions));
  },

  async remove(request: FastifyRequest, reply: FastifyReply) {
    const { id, date } = parseWith(sessionParamsSchema, request.params);
    await measurementService.remove(request.user!, id, date);
    return reply.status(204).send();
  },
};
