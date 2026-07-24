import { Prisma } from '@prisma/client';
import { prisma } from '../database/client.js';
import type { MeasurementSessionJson } from '../types/index.js';
import type { SessionBody, SessionPatch } from '../schemas/session.schema.js';
import {
  measurementToJson,
  sessionBodyToColumns,
  sessionPatchToColumns,
} from './measurement.mapper.js';
import { isoDateToUtc } from '../utils/dates.js';

export const measurementRepository = {
  async listBySubject(subjectId: string): Promise<MeasurementSessionJson[]> {
    const rows = await prisma.measurementSession.findMany({
      where: { subjectId },
      orderBy: { date: 'asc' },
    });
    return rows.map(measurementToJson);
  },

  /** Upsert on (subject, date) — the legacy write semantics. */
  async upsert(subjectId: string, date: string, body: SessionBody): Promise<MeasurementSessionJson> {
    const columns = sessionBodyToColumns(date, body);
    const row = await prisma.measurementSession.upsert({
      where: { subjectId_date: { subjectId, date: columns.date } },
      create: { subjectId, ...columns },
      update: columns,
    });
    return measurementToJson(row);
  },

  /** Partial update of an existing session; null if no session exists at that date. */
  async patch(
    subjectId: string,
    date: string,
    patch: SessionPatch,
  ): Promise<MeasurementSessionJson | null> {
    try {
      const row = await prisma.measurementSession.update({
        where: { subjectId_date: { subjectId, date: isoDateToUtc(date) } },
        data: sessionPatchToColumns(patch),
      });
      return measurementToJson(row);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') return null;
      throw e;
    }
  },

  /** Bulk upsert — all rows land or none do (import is all-or-nothing). */
  async upsertMany(
    subjectId: string,
    rows: Array<{ date: string; body: SessionBody }>,
  ): Promise<number> {
    await prisma.$transaction(
      rows.map(({ date, body }) => {
        const columns = sessionBodyToColumns(date, body);
        return prisma.measurementSession.upsert({
          where: { subjectId_date: { subjectId, date: columns.date } },
          create: { subjectId, ...columns },
          update: columns,
        });
      }),
    );
    return rows.length;
  },

  async delete(subjectId: string, date: string): Promise<void> {
    await prisma.measurementSession.deleteMany({
      where: { subjectId, date: isoDateToUtc(date) },
    });
  },
};
