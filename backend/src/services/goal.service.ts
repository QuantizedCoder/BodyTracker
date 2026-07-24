import { Prisma } from '@prisma/client';
import { goalRepository } from '../repositories/goal.repository.js';
import { audit } from './audit.service.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { goalTargetError, type GoalBody, type GoalMetricKey } from '../schemas/goal.schema.js';
import type { AuthenticatedUser, GoalJson } from '../types/index.js';

export const goalService = {
  async listForSubject(user: AuthenticatedUser, subjectId: string): Promise<GoalJson[]> {
    if (user.role !== 'admin' && user.subjectId !== subjectId) {
      throw new ForbiddenError();
    }
    return goalRepository.listBySubject(subjectId);
  },

  async upsert(
    actor: AuthenticatedUser,
    subjectId: string,
    metricKey: GoalMetricKey,
    body: GoalBody,
  ): Promise<GoalJson> {
    const boundsError = goalTargetError(metricKey, body.targetValue);
    if (boundsError) throw new BadRequestError(boundsError);
    try {
      const goal = await goalRepository.upsert(subjectId, metricKey, body.targetValue, body.dueDate);
      await audit(actor, 'goal.upsert', 'goal', `${subjectId}/${metricKey}`, {
        targetValue: body.targetValue,
        dueDate: body.dueDate,
      });
      return goal;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003') {
        throw new BadRequestError('unknown subject id');
      }
      throw e;
    }
  },

  async remove(actor: AuthenticatedUser, subjectId: string, metricKey: GoalMetricKey): Promise<void> {
    const deleted = await goalRepository.delete(subjectId, metricKey);
    if (!deleted) throw new NotFoundError('goal not found');
    await audit(actor, 'goal.delete', 'goal', `${subjectId}/${metricKey}`);
  },
};
