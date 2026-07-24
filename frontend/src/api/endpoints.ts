import { apiRequest } from './client';
import type {
  AdminUser,
  AuditPage,
  AuthUser,
  Goal,
  MeasurementSession,
  Role,
  Sex,
  Subject,
} from '@/types';

// ---------- auth ----------
export const authApi = {
  me: () => apiRequest<AuthUser>('/auth/me'),
  login: (username: string, password: string) =>
    apiRequest<AuthUser>('/auth/login', { method: 'POST', body: { username, password } }),
  logout: () => apiRequest<void>('/auth/logout', { method: 'POST' }),
};

// ---------- subjects & sessions ----------
export const subjectsApi = {
  list: () => apiRequest<Subject[]>('/subjects'),
  sessions: (subjectId: string) =>
    apiRequest<MeasurementSession[]>(`/subjects/${encodeURIComponent(subjectId)}/sessions`),
  upsertSession: (subjectId: string, session: MeasurementSession) =>
    apiRequest<MeasurementSession>(
      `/subjects/${encodeURIComponent(subjectId)}/sessions/${session.date}`,
      { method: 'PUT', body: session },
    ),
  deleteSession: (subjectId: string, date: string) =>
    apiRequest<void>(`/subjects/${encodeURIComponent(subjectId)}/sessions/${date}`, {
      method: 'DELETE',
    }),
  /** Download URL for the authenticated CSV/JSON export (cookie-auth GET). */
  exportUrl: (subjectId: string, format: 'csv' | 'json') =>
    `/api/subjects/${encodeURIComponent(subjectId)}/sessions/export?format=${format}`,
  importSessions: (subjectId: string, sessions: Array<Record<string, unknown>>) =>
    apiRequest<{ imported: number }>(
      `/subjects/${encodeURIComponent(subjectId)}/sessions/import`,
      { method: 'POST', body: { sessions } },
    ),
};

// ---------- goals ----------
export interface GoalInput {
  targetValue: number;
  dueDate?: string | null;
}

export const goalsApi = {
  list: (subjectId: string) =>
    apiRequest<Goal[]>(`/subjects/${encodeURIComponent(subjectId)}/goals`),
  upsert: (subjectId: string, metricKey: string, input: GoalInput) =>
    apiRequest<Goal>(
      `/subjects/${encodeURIComponent(subjectId)}/goals/${encodeURIComponent(metricKey)}`,
      { method: 'PUT', body: input },
    ),
  remove: (subjectId: string, metricKey: string) =>
    apiRequest<void>(
      `/subjects/${encodeURIComponent(subjectId)}/goals/${encodeURIComponent(metricKey)}`,
      { method: 'DELETE' },
    ),
};

// ---------- audit ----------
export interface AuditFilters {
  action?: string;
  actor?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export const auditApi = {
  list: (filters: AuditFilters) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== '') params.set(key, String(value));
    }
    const qs = params.toString();
    return apiRequest<AuditPage>(`/admin/audit${qs ? `?${qs}` : ''}`);
  },
};

// ---------- admin ----------
export interface CreateUserInput {
  username: string;
  password: string;
  role: Role;
  subjectId?: string;
}

export interface UpdateUserInput {
  username: string;
  role: Role;
  subjectId?: string;
}

export interface SubjectInput {
  name: string;
  sex: Sex;
  birthDate: string;
}

export const adminApi = {
  listUsers: () => apiRequest<AdminUser[]>('/admin/users'),
  createUser: (input: CreateUserInput) =>
    apiRequest<AdminUser>('/admin/users', { method: 'POST', body: input }),
  updateUser: (id: string, input: UpdateUserInput) =>
    apiRequest<AdminUser>(`/admin/users/${encodeURIComponent(id)}`, { method: 'PUT', body: input }),
  resetPassword: (id: string, password: string) =>
    apiRequest<void>(`/admin/users/${encodeURIComponent(id)}/password`, {
      method: 'PUT',
      body: { password },
    }),
  deleteUser: (id: string) =>
    apiRequest<void>(`/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  createSubject: (input: SubjectInput) =>
    apiRequest<Subject>('/admin/subjects', { method: 'POST', body: input }),
  updateSubject: (id: string, input: SubjectInput) =>
    apiRequest<Subject>(`/admin/subjects/${encodeURIComponent(id)}`, { method: 'PUT', body: input }),
  deleteSubject: (id: string) =>
    apiRequest<{ deletedSessions: number; deletedUsers: number }>(
      `/admin/subjects/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),
};
