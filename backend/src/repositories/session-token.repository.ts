import { prisma } from '../database/client.js';
import type { AuthenticatedUser, Role } from '../types/index.js';

export interface ActiveSession {
  sessionId: string;
  expiresAt: Date;
  user: AuthenticatedUser;
}

/** Login-session (auth token) persistence — distinct from measurement sessions. */
export const sessionTokenRepository = {
  async create(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    await prisma.userSession.create({ data: { userId, tokenHash, expiresAt } });
  },

  async findActiveByTokenHash(tokenHash: string): Promise<ActiveSession | null> {
    const row = await prisma.userSession.findFirst({
      where: { tokenHash, expiresAt: { gt: new Date() } },
      include: { user: true },
    });
    if (!row) return null;
    return {
      sessionId: row.id,
      expiresAt: row.expiresAt,
      user: {
        id: row.user.id,
        username: row.user.username,
        role: row.user.role as Role,
        subjectId: row.user.subjectId,
      },
    };
  },

  async updateExpiry(sessionId: string, expiresAt: Date): Promise<void> {
    await prisma.userSession.updateMany({ where: { id: sessionId }, data: { expiresAt } });
  },

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    await prisma.userSession.deleteMany({ where: { tokenHash } });
  },

  async deleteAllForUser(userId: string): Promise<void> {
    await prisma.userSession.deleteMany({ where: { userId } });
  },

  async purgeExpired(): Promise<number> {
    const { count } = await prisma.userSession.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
    return count;
  },
};
