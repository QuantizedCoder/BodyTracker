import type { Subject } from '@prisma/client';
import { prisma } from '../database/client.js';
import type { SubjectJson } from '../types/index.js';
import { toIsoDate, isoDateToUtc } from '../utils/dates.js';

export function subjectToJson(row: Subject): SubjectJson {
  return {
    id: row.id,
    name: row.name,
    sex: row.sex as SubjectJson['sex'],
    birthDate: toIsoDate(row.birthDate),
  };
}

export const subjectRepository = {
  async list(): Promise<SubjectJson[]> {
    const rows = await prisma.subject.findMany({ orderBy: { id: 'asc' } });
    return rows.map(subjectToJson);
  },

  async exists(id: string): Promise<boolean> {
    return (await prisma.subject.count({ where: { id } })) > 0;
  },

  async create(data: { id: string; name: string; sex: string; birthDate: string }): Promise<SubjectJson> {
    const row = await prisma.subject.create({
      data: { ...data, birthDate: isoDateToUtc(data.birthDate) },
    });
    return subjectToJson(row);
  },

  async update(
    id: string,
    data: { name: string; sex: string; birthDate: string },
  ): Promise<SubjectJson | null> {
    const { count } = await prisma.subject.updateMany({
      where: { id },
      data: { ...data, birthDate: isoDateToUtc(data.birthDate) },
    });
    if (count === 0) return null;
    const row = await prisma.subject.findUniqueOrThrow({ where: { id } });
    return subjectToJson(row);
  },

  /**
   * Deletes a person entirely — their login(s), active login sessions, all
   * measurement sessions, and any goals — in one transaction.
   */
  async deleteCascade(id: string): Promise<{ deletedSessions: number; deletedUsers: number } | null> {
    return prisma.$transaction(async (tx) => {
      const exists = await tx.subject.count({ where: { id } });
      if (exists === 0) return null;
      await tx.userSession.deleteMany({ where: { user: { subjectId: id } } });
      const { count: deletedUsers } = await tx.appUser.deleteMany({ where: { subjectId: id } });
      const { count: deletedSessions } = await tx.measurementSession.deleteMany({
        where: { subjectId: id },
      });
      await tx.goal.deleteMany({ where: { subjectId: id } });
      await tx.subject.delete({ where: { id } });
      return { deletedSessions, deletedUsers };
    });
  },
};
