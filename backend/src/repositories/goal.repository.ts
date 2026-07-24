import type { Goal, Prisma } from '@prisma/client';
import { prisma } from '../database/client.js';
import type { GoalJson } from '../types/index.js';
import { toIsoDate, isoDateToUtc } from '../utils/dates.js';

function goalToJson(row: Goal): GoalJson {
  return {
    metricKey: row.metricKey,
    targetValue: row.targetValue == null ? null : row.targetValue.toNumber(),
    dueDate: row.dueDate == null ? null : toIsoDate(row.dueDate),
  };
}

export const goalRepository = {
  async listBySubject(subjectId: string): Promise<GoalJson[]> {
    const rows = await prisma.goal.findMany({
      where: { subjectId },
      orderBy: { metricKey: 'asc' },
    });
    return rows.map(goalToJson);
  },

  /** One goal per (subject, metric) — enforced by the unique index. */
  async upsert(
    subjectId: string,
    metricKey: string,
    targetValue: number,
    dueDate: string | null,
  ): Promise<GoalJson> {
    const data: Prisma.GoalUncheckedCreateInput = {
      subjectId,
      metricKey,
      targetValue,
      dueDate: dueDate == null ? null : isoDateToUtc(dueDate),
    };
    const row = await prisma.goal.upsert({
      where: { subjectId_metricKey: { subjectId, metricKey } },
      create: data,
      update: { targetValue: data.targetValue, dueDate: data.dueDate },
    });
    return goalToJson(row);
  },

  async delete(subjectId: string, metricKey: string): Promise<boolean> {
    const { count } = await prisma.goal.deleteMany({ where: { subjectId, metricKey } });
    return count > 0;
  },
};
