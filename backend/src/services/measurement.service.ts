import { Prisma } from '@prisma/client';
import { measurementRepository } from '../repositories/measurement.repository.js';
import { audit } from './audit.service.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import type { AuthenticatedUser, MeasurementSessionJson } from '../types/index.js';
import { sessionBodySchema, type SessionBody, type SessionPatch } from '../schemas/session.schema.js';
import { isValidIsoDate } from '../utils/dates.js';

export const measurementService = {
  async listForSubject(
    user: AuthenticatedUser,
    subjectId: string,
  ): Promise<MeasurementSessionJson[]> {
    if (user.role !== 'admin' && user.subjectId !== subjectId) {
      throw new ForbiddenError();
    }
    return measurementRepository.listBySubject(subjectId);
  },

  /** Upsert on (subject, date) — creating and editing share this write path. */
  async upsert(
    actor: AuthenticatedUser,
    subjectId: string,
    date: string,
    body: SessionBody,
  ): Promise<MeasurementSessionJson> {
    try {
      const session = await measurementRepository.upsert(subjectId, date, body);
      await audit(actor, 'session.upsert', 'session', `${subjectId}/${date}`);
      return session;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003') {
        throw new BadRequestError('unknown subject id');
      }
      throw e;
    }
  },

  /** Partial correction of an existing session — only the provided fields change. */
  async patch(
    actor: AuthenticatedUser,
    subjectId: string,
    date: string,
    patch: SessionPatch,
  ): Promise<MeasurementSessionJson> {
    const session = await measurementRepository.patch(subjectId, date, patch);
    if (!session) throw new NotFoundError('session not found');
    await audit(actor, 'session.patch', 'session', `${subjectId}/${date}`);
    return session;
  },

  /**
   * Bulk import (CSV upload, parsed client-side into session bodies).
   * Validates every row first and imports all-or-nothing, so a typo in row
   * 40 doesn't leave half a file behind.
   */
  async import(
    actor: AuthenticatedUser,
    subjectId: string,
    rawRows: Array<Record<string, unknown>>,
  ): Promise<{ imported: number }> {
    const rows: Array<{ date: string; body: SessionBody }> = [];
    const seen = new Set<string>();
    for (const [index, raw] of rawRows.entries()) {
      const { date, ...rest } = raw;
      if (typeof date !== 'string' || !isValidIsoDate(date)) {
        throw new BadRequestError(`row ${index + 1}: invalid or missing date`);
      }
      if (seen.has(date)) {
        throw new BadRequestError(`row ${index + 1}: duplicate date ${date}`);
      }
      seen.add(date);
      const parsed = sessionBodySchema.safeParse(rest);
      if (!parsed.success) {
        const message = parsed.error.issues[0]?.message ?? 'invalid values';
        throw new BadRequestError(`row ${index + 1} (${date}): ${message}`);
      }
      rows.push({ date, body: parsed.data });
    }

    try {
      const imported = await measurementRepository.upsertMany(subjectId, rows);
      await audit(actor, 'session.import', 'session', subjectId, { count: imported });
      return { imported };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003') {
        throw new BadRequestError('unknown subject id');
      }
      throw e;
    }
  },

  async remove(actor: AuthenticatedUser, subjectId: string, date: string): Promise<void> {
    await measurementRepository.delete(subjectId, date);
    await audit(actor, 'session.delete', 'session', `${subjectId}/${date}`);
  },
};
