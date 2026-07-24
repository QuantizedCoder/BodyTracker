import type {
  Band,
  Classification,
  Delta,
  DerivedSession,
  MeasurementSession,
  Tone,
  TrendDirection,
} from '@/types';
import type { Category } from './labels';

/**
 * Derivation, classification-band, and delta logic — ported verbatim from
 * the legacy mock-data.js. Only raw measurements are persisted; everything
 * here is computed at read time.
 */

export function computeDerived(s: MeasurementSession): DerivedSession {
  const heightM = s.estaturaCm != null ? s.estaturaCm / 100 : null;
  const imc = s.pesoKg != null && heightM ? s.pesoKg / (heightM * heightM) : null;
  const pctKg = (pct: number | null): number | null =>
    s.pesoKg != null && pct != null ? s.pesoKg * (pct / 100) : null;
  const grasaKg = pctKg(s.grasaPct);
  const masaMagraKg = s.pesoKg != null && grasaKg != null ? s.pesoKg - grasaKg : null;
  const icc = s.circ.cintura != null && s.circ.cadera != null ? s.circ.cintura / s.circ.cadera : null;
  const ice = s.circ.cintura != null && s.estaturaCm != null ? s.circ.cintura / s.estaturaCm : null;
  return {
    ...s,
    imc,
    grasaKg,
    musculoKg: pctKg(s.musculoPct),
    masaVisceralKg: pctKg(s.masaVisceralPct),
    masaOseaKg: pctKg(s.masaOseaPct),
    masaMagraKg,
    icc,
    ice,
  };
}

export function getAge(birthDate: string, onDate: string): number {
  const b = new Date(birthDate);
  const d = new Date(onDate);
  let age = d.getFullYear() - b.getFullYear();
  const m = d.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && d.getDate() < b.getDate())) age--;
  return age;
}

/** Ordered ascending by `max` — a value falls in the lowest band whose max it doesn't exceed. */
export const BANDS: Record<string, Band[]> = {
  imc: [
    { max: 16.5, es: 'Bajo peso', en: 'Underweight', tone: 'warn' },
    { max: 24.9, es: 'Normopeso', en: 'Normal', tone: 'good' },
    { max: 29.9, es: 'Sobrepeso', en: 'Overweight', tone: 'warn' },
    { max: Infinity, es: 'Obesidad', en: 'Obese', tone: 'bad' },
  ],
  grasaPct: [
    { max: 13, es: 'Esencial', en: 'Essential', tone: 'ok' },
    { max: 20, es: 'Atletas', en: 'Athletic', tone: 'good' },
    { max: 27, es: 'Promedio', en: 'Average', tone: 'ok' },
    { max: 32, es: 'Arriba del promedio', en: 'Above average', tone: 'warn' },
    { max: Infinity, es: 'Exceso', en: 'Excess', tone: 'bad' },
  ],
  musculoPct: [
    { max: 36, es: 'Bajo', en: 'Low', tone: 'bad' },
    { max: 44, es: 'Aceptable', en: 'Acceptable', tone: 'warn' },
    { max: 47, es: 'Bueno', en: 'Good', tone: 'ok' },
    { max: Infinity, es: 'Excelente', en: 'Excellent', tone: 'good' },
  ],
  masaVisceralPct: [
    { max: 17, es: 'Demasiado bajo', en: 'Too low', tone: 'warn' },
    { max: 30, es: 'Saludable', en: 'Healthy', tone: 'good' },
    { max: 36, es: 'Sobrepeso', en: 'Overweight', tone: 'warn' },
    { max: Infinity, es: 'Obesidad', en: 'Obese', tone: 'bad' },
  ],
};

export function classify(metricKey: string, value: number | null | undefined): Classification | null {
  const bands = BANDS[metricKey];
  if (!bands || value == null) return null;
  const band = bands.find((b) => value <= b.max) ?? bands[bands.length - 1]!;
  return { ...band, bandIndex: bands.indexOf(band), bandCount: bands.length };
}

/** Which way is "better" per metric, for delta coloring. */
const DIRECTION: Record<string, TrendDirection> = {
  pesoKg: 'neutral', imc: 'neutral', grasaPct: 'down', musculoPct: 'up',
  masaVisceralPct: 'down', masaOseaPct: 'neutral', masaMagraKg: 'up',
  tricep: 'down', bicep: 'down', subescapular: 'down', crestaIliaca: 'down',
  supraespinal: 'down', abdominal: 'down', muslo: 'down', pantorrilla: 'down',
};

export function directionFor(metricKey: string, category?: Category): TrendDirection {
  if (category?.group === 'pliegues') return 'down';
  if (category?.group) return 'neutral'; // circ, diametros, somatotype — no inherent good/bad
  return DIRECTION[metricKey] ?? 'neutral';
}

export function computeDelta(
  current: number | null | undefined,
  previous: number | null | undefined,
  direction: TrendDirection,
): Delta | null {
  if (current == null || previous == null || Number.isNaN(current) || Number.isNaN(previous)) {
    return null;
  }
  const diff = current - previous;
  const arrow = diff > 0.0001 ? 'up' : diff < -0.0001 ? 'down' : 'flat';
  let tone: Tone = 'neutral';
  if (Math.abs(diff) > 0.0001) {
    if (direction === 'down') tone = diff < 0 ? 'good' : 'bad';
    else if (direction === 'up') tone = diff > 0 ? 'good' : 'bad';
  }
  return { diff, arrow, tone };
}

/** Reads a metric value out of a session, honoring the category's group nesting. */
export function getMetricValue(
  session: Partial<DerivedSession> | null | undefined,
  category: Category,
  key: string,
): number | null {
  if (!session) return null;
  if (category.group === 'circ') return session.circ?.[key as keyof typeof session.circ] ?? null;
  if (category.group === 'pliegues') return session.pliegues?.[key as keyof typeof session.pliegues] ?? null;
  if (category.group === 'diametros') return session.diametros?.[key as keyof typeof session.diametros] ?? null;
  if (category.group === 'somatotype') return session.somatotype?.[key as keyof typeof session.somatotype] ?? null;
  const value = session[key as keyof DerivedSession];
  return typeof value === 'number' ? value : null;
}
