export type Role = 'admin' | 'user';
export type Sex = 'M' | 'F';
export type Language = 'es' | 'en';

export interface AuthUser {
  username: string;
  role: Role;
  subjectId: string | null;
}

export interface Subject {
  id: string;
  name: string;
  sex: Sex;
  birthDate: string; // YYYY-MM-DD
}

export interface CircumferenceGroup {
  brazo: number | null;
  brazoContraido: number | null;
  cintura: number | null;
  abdomen: number | null;
  cadera: number | null;
  musloSuperior: number | null;
  musloInferior: number | null;
  pantorrilla: number | null;
}

export interface SkinfoldGroup {
  tricep: number | null;
  bicep: number | null;
  subescapular: number | null;
  crestaIliaca: number | null;
  supraespinal: number | null;
  abdominal: number | null;
  muslo: number | null;
  pantorrilla: number | null;
}

export interface BoneBreadthGroup {
  humeral: number | null;
  femoral: number | null;
  bioestiloideo: number | null;
}

export interface Somatotype {
  endomorfia: number;
  mesomorfia: number;
  ectomorfia: number;
}

/** A measurement session as returned by the API (raw stored values only). */
export interface MeasurementSession {
  date: string; // YYYY-MM-DD
  pesoKg: number | null;
  estaturaCm: number | null;
  grasaPct: number | null;
  musculoPct: number | null;
  masaVisceralPct: number | null;
  masaOseaPct: number | null;
  circ: CircumferenceGroup;
  pliegues: SkinfoldGroup;
  diametros: BoneBreadthGroup;
  somatotype?: Somatotype;
}

/** A session plus the metrics derived client-side at read time. */
export interface DerivedSession extends MeasurementSession {
  imc: number | null;
  grasaKg: number | null;
  musculoKg: number | null;
  masaVisceralKg: number | null;
  masaOseaKg: number | null;
  masaMagraKg: number | null;
  icc: number | null;
  ice: number | null;
}

export interface AdminUser {
  id: string;
  username: string;
  role: Role;
  subjectId: string | null;
  subjectName: string | null;
  createdAt: string;
}

export type Tone = 'good' | 'ok' | 'warn' | 'bad' | 'neutral';

export interface Band {
  max: number;
  es: string;
  en: string;
  tone: Tone;
}

export interface Classification extends Band {
  bandIndex: number;
  bandCount: number;
}

export type TrendDirection = 'up' | 'down' | 'neutral';

export interface Delta {
  diff: number;
  arrow: 'up' | 'down' | 'flat';
  tone: Tone;
}

/** A per-metric target for a subject (goals feature). */
export interface Goal {
  metricKey: string;
  targetValue: number | null;
  dueDate: string | null; // YYYY-MM-DD
}

/** One audit-log entry (admin activity panel). */
export interface AuditEntry {
  id: string;
  at: string; // ISO timestamp
  actor: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  detail: unknown;
}

export interface AuditPage {
  total: number;
  entries: AuditEntry[];
}
