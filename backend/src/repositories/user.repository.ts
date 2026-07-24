import type { AppUser } from '@prisma/client';
import { prisma } from '../database/client.js';
import type { Role } from '../types/index.js';

export interface UserListItem {
  id: string;
  username: string;
  role: Role;
  subjectId: string | null;
  subjectName: string | null;
  createdAt: Date;
}

export const userRepository = {
  findByUsername(username: string): Promise<AppUser | null> {
    return prisma.appUser.findUnique({ where: { username } });
  },

  findById(id: string): Promise<AppUser | null> {
    return prisma.appUser.findUnique({ where: { id } });
  },

  async list(): Promise<UserListItem[]> {
    const rows = await prisma.appUser.findMany({
      include: { subject: { select: { name: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => ({
      id: r.id,
      username: r.username,
      role: r.role as Role,
      subjectId: r.subjectId,
      subjectName: r.subject?.name ?? null,
      createdAt: r.createdAt,
    }));
  },

  create(data: { username: string; passwordHash: string; role: Role; subjectId: string | null }): Promise<AppUser> {
    return prisma.appUser.create({ data });
  },

  async update(
    id: string,
    data: { username: string; role: Role; subjectId: string | null },
  ): Promise<AppUser | null> {
    const { count } = await prisma.appUser.updateMany({ where: { id }, data });
    if (count === 0) return null;
    return prisma.appUser.findUnique({ where: { id } });
  },

  async updatePassword(id: string, passwordHash: string): Promise<boolean> {
    const { count } = await prisma.appUser.updateMany({ where: { id }, data: { passwordHash } });
    return count > 0;
  },

  async delete(id: string): Promise<boolean> {
    const { count } = await prisma.appUser.deleteMany({ where: { id } });
    return count > 0;
  },

  async otherAdminExists(excludeId: string): Promise<boolean> {
    const count = await prisma.appUser.count({
      where: { role: 'admin', id: { not: excludeId } },
    });
    return count > 0;
  },

  async adminExists(): Promise<boolean> {
    return (await prisma.appUser.count({ where: { role: 'admin' } })) > 0;
  },
};
