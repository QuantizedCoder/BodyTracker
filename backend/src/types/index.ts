export type Role = 'admin' | 'user';

/** The authenticated caller, attached to every request by the auth plugin. */
export interface AuthenticatedUser {
  id: string;
  username: string;
  role: Role;
  subjectId: string | null;
}

export interface SubjectJson {
  id: string;
  name: string;
  sex: 'M' | 'F';
  birthDate: string; // YYYY-MM-DD
}

/** A per-metric target for a subject. */
export interface GoalJson {
  metricKey: string;
  targetValue: number | null;
  dueDate: string | null; // YYYY-MM-DD
}

/** One audit-log entry as served to the admin panel. */
export interface AuditEntryJson {
  id: string;
  at: string; // ISO timestamp
  actor: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  detail: unknown;
}

/** The nested session JSON shape the frontend consumes (legacy contract). */
export interface MeasurementSessionJson {
  date: string; // YYYY-MM-DD
  pesoKg: number | null;
  estaturaCm: number | null;
  grasaPct: number | null;
  musculoPct: number | null;
  masaVisceralPct: number | null;
  masaOseaPct: number | null;
  circ: {
    brazo: number | null;
    brazoContraido: number | null;
    cintura: number | null;
    abdomen: number | null;
    cadera: number | null;
    musloSuperior: number | null;
    musloInferior: number | null;
    pantorrilla: number | null;
  };
  pliegues: {
    tricep: number | null;
    bicep: number | null;
    subescapular: number | null;
    crestaIliaca: number | null;
    supraespinal: number | null;
    abdominal: number | null;
    muslo: number | null;
    pantorrilla: number | null;
  };
  diametros: {
    humeral: number | null;
    femoral: number | null;
    bioestiloideo: number | null;
  };
  somatotype?: {
    endomorfia: number;
    mesomorfia: number;
    ectomorfia: number;
  };
}

declare module 'fastify' {
  interface FastifyRequest {
    user: AuthenticatedUser | null;
  }
}
