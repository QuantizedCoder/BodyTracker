import type { Prisma } from '@prisma/client';
import { prisma } from '../database/client.js';
import type { AuditEntryJson } from '../types/index.js';
import type { AuditQuery } from '../schemas/audit.schema.js';
import { isoDateToUtc } from '../utils/dates.js';

export interface AuditEntry {
  actorId: string | null;
  actor: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  detail: Record<string, unknown> | null;
}

export const auditRepository = {
  async insert(entry: AuditEntry): Promise<void> {
    await prisma.auditLog.create({
      data: {
        actorId: entry.actorId,
        actor: entry.actor,
        action: entry.action,
        targetType: entry.targetType,
        targetId: entry.targetId,
        detail: (entry.detail ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  },

  /** Newest-first page of entries plus the total for the same filters. */
  async list(query: AuditQuery): Promise<{ total: number; entries: AuditEntryJson[] }> {
    const where: Prisma.AuditLogWhereInput = {};
    if (query.action) where.action = { startsWith: query.action };
    if (query.actor) where.actor = { contains: query.actor, mode: 'insensitive' };
    if (query.from || query.to) {
      where.at = {
        ...(query.from ? { gte: isoDateToUtc(query.from) } : {}),
        // `to` is inclusive as a calendar day → exclusive upper bound at the next midnight.
        ...(query.to ? { lt: new Date(isoDateToUtc(query.to).getTime() + 86_400_000) } : {}),
      };
    }
    const [total, rows] = await prisma.$transaction([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { at: 'desc' },
        skip: query.offset,
        take: query.limit,
      }),
    ]);
    return {
      total,
      entries: rows.map((r) => ({
        id: r.id,
        at: r.at.toISOString(),
        actor: r.actor,
        action: r.action,
        targetType: r.targetType,
        targetId: r.targetId,
        detail: r.detail ?? null,
      })),
    };
  },
};
