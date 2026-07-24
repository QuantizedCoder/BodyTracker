import { Prisma } from '@prisma/client';
import { userRepository, type UserListItem } from '../repositories/user.repository.js';
import { sessionTokenRepository } from '../repositories/session-token.repository.js';
import { audit } from './audit.service.js';
import { hashPassword, passwordPolicyError } from '../utils/password.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';
import type { AuthenticatedUser, Role } from '../types/index.js';
import type { CreateUserBody, UpdateUserBody } from '../schemas/user.schema.js';

function mapDbError(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === 'P2002') throw new ConflictError('username already exists');
    if (e.code === 'P2003') throw new BadRequestError('unknown subject id');
  }
  throw e;
}

export const userService = {
  list(): Promise<UserListItem[]> {
    return userRepository.list();
  },

  async create(actor: AuthenticatedUser, body: CreateUserBody) {
    const policyError = passwordPolicyError(body.password);
    if (policyError) throw new BadRequestError(policyError);
    const subjectId = body.role === 'user' ? (body.subjectId as string) : null;
    const user = await userRepository
      .create({
        username: body.username,
        passwordHash: hashPassword(body.password),
        role: body.role,
        subjectId,
      })
      .catch(mapDbError);
    await audit(actor, 'user.create', 'user', user.id, {
      username: user.username,
      role: user.role,
      subjectId: user.subjectId,
    });
    return {
      id: user.id,
      username: user.username,
      role: user.role as Role,
      subjectId: user.subjectId,
      createdAt: user.createdAt,
    };
  },

  async update(actor: AuthenticatedUser, id: string, body: UpdateUserBody) {
    const target = await userRepository.findById(id);
    // The admin panel can't create new admins, so it can't promote one
    // either — the sole admin account only comes from env-var bootstrap.
    if (body.role === 'admin' && target?.role !== 'admin') {
      throw new BadRequestError('admin accounts are managed via environment configuration, not the admin panel');
    }
    // Refuse to demote the last remaining admin — that would leave the app
    // with no admin login at all, recoverable only at the database level.
    if (body.role !== 'admin') {
      if (target?.role === 'admin' && !(await userRepository.otherAdminExists(id))) {
        throw new BadRequestError('cannot demote the last remaining admin');
      }
    }
    const subjectId = body.role === 'user' ? (body.subjectId as string) : null;
    const user = await userRepository
      .update(id, { username: body.username, role: body.role, subjectId })
      .catch(mapDbError);
    if (!user) throw new NotFoundError('user not found');
    await audit(actor, 'user.update', 'user', user.id, {
      username: user.username,
      role: user.role,
      subjectId: user.subjectId,
    });
    return {
      id: user.id,
      username: user.username,
      role: user.role as Role,
      subjectId: user.subjectId,
    };
  },

  /** Resets a password and revokes that user's existing sessions, so a stolen
   *  or shared old login stops working the moment it's reset. */
  async resetPassword(actor: AuthenticatedUser, id: string, password: string): Promise<void> {
    const policyError = passwordPolicyError(password);
    if (policyError) throw new BadRequestError(policyError);
    const updated = await userRepository.updatePassword(id, hashPassword(password));
    if (!updated) throw new NotFoundError('user not found');
    await sessionTokenRepository.deleteAllForUser(id);
    await audit(actor, 'user.password_reset', 'user', id);
  },

  /** Removes a login only — the person and their logged sessions stay intact. */
  async remove(actor: AuthenticatedUser, id: string): Promise<void> {
    if (id === actor.id) throw new BadRequestError('cannot delete your own account');
    const deleted = await userRepository.delete(id);
    if (!deleted) throw new NotFoundError('user not found');
    await audit(actor, 'user.delete', 'user', id);
  },
};
