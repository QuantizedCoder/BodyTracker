import { subjectRepository } from '../repositories/subject.repository.js';
import { audit } from './audit.service.js';
import { slugify } from '../utils/slugify.js';
import { NotFoundError } from '../utils/errors.js';
import type { AuthenticatedUser, SubjectJson } from '../types/index.js';
import type { SubjectBody } from '../schemas/subject.schema.js';

export const subjectService = {
  /** Subjects visible to the caller — everyone for an admin, own subject only otherwise. */
  async listVisibleTo(user: AuthenticatedUser): Promise<SubjectJson[]> {
    const subjects = await subjectRepository.list();
    if (user.role === 'admin') return subjects;
    return subjects.filter((s) => s.id === user.subjectId);
  },

  async create(actor: AuthenticatedUser, body: SubjectBody): Promise<SubjectJson> {
    const base = slugify(body.name);
    let id = base;
    for (let n = 2; await subjectRepository.exists(id); n++) {
      id = `${base}-${n}`;
    }
    const subject = await subjectRepository.create({ id, ...body });
    await audit(actor, 'subject.create', 'subject', id, { name: body.name });
    return subject;
  },

  async update(actor: AuthenticatedUser, id: string, body: SubjectBody): Promise<SubjectJson> {
    const subject = await subjectRepository.update(id, body);
    if (!subject) throw new NotFoundError('subject not found');
    await audit(actor, 'subject.update', 'subject', id, { name: body.name });
    return subject;
  },

  async remove(
    actor: AuthenticatedUser,
    id: string,
  ): Promise<{ deletedSessions: number; deletedUsers: number }> {
    const result = await subjectRepository.deleteCascade(id);
    if (!result) throw new NotFoundError('subject not found');
    await audit(actor, 'subject.delete', 'subject', id, result);
    return result;
  },
};
