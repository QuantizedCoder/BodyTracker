import type { DerivedSession, Language } from '@/types';
import { metricLabel, metricUnit, decimalsFor } from './labels';
import { clamp01 } from '@/lib/format';

/**
 * Goal metric vocabulary — must match the backend's GOAL_METRIC_KEYS
 * (backend/src/schemas/goal.schema.ts): plain keys for basics/composition
 * (including client-derived imc / masaMagraKg) and group-prefixed keys for
 * the grouped measurements, so the two "pantorrilla"s can't collide.
 */
export interface GoalMetricGroup {
  categoryKey: 'basicas' | 'composicion' | 'circunferencias' | 'pliegues' | 'diametros';
  keys: string[];
}

export const GOAL_METRIC_GROUPS: GoalMetricGroup[] = [
  { categoryKey: 'basicas', keys: ['pesoKg', 'imc', 'masaMagraKg'] },
  {
    categoryKey: 'composicion',
    keys: ['grasaPct', 'musculoPct', 'masaVisceralPct', 'masaOseaPct'],
  },
  {
    categoryKey: 'circunferencias',
    keys: [
      'circ.brazo', 'circ.brazoContraido', 'circ.cintura', 'circ.abdomen',
      'circ.cadera', 'circ.musloSuperior', 'circ.musloInferior', 'circ.pantorrilla',
    ],
  },
  {
    categoryKey: 'pliegues',
    keys: [
      'pliegues.tricep', 'pliegues.bicep', 'pliegues.subescapular', 'pliegues.crestaIliaca',
      'pliegues.supraespinal', 'pliegues.abdominal', 'pliegues.muslo', 'pliegues.pantorrilla',
    ],
  },
  {
    categoryKey: 'diametros',
    keys: ['diametros.humeral', 'diametros.femoral', 'diametros.bioestiloideo'],
  },
];

/** The un-prefixed key used for label/unit/decimals lookups. */
export function goalLabelKey(metricKey: string): string {
  const dot = metricKey.indexOf('.');
  return dot === -1 ? metricKey : metricKey.slice(dot + 1);
}

export function goalMetricLabel(metricKey: string, lang: Language): string {
  return metricLabel(goalLabelKey(metricKey), lang);
}

export function goalMetricUnit(metricKey: string): string {
  return metricUnit(goalLabelKey(metricKey));
}

export function goalMetricDecimals(metricKey: string): number {
  return decimalsFor(goalLabelKey(metricKey));
}

/** Reads a goal metric out of a derived session, honoring the group prefix. */
export function goalMetricValue(
  session: DerivedSession | null | undefined,
  metricKey: string,
): number | null {
  if (!session) return null;
  const dot = metricKey.indexOf('.');
  if (dot === -1) {
    const value = session[metricKey as keyof DerivedSession];
    return typeof value === 'number' ? value : null;
  }
  const group = metricKey.slice(0, dot) as 'circ' | 'pliegues' | 'diametros';
  const field = metricKey.slice(dot + 1);
  const values = session[group] as unknown as Record<string, number | null> | undefined;
  const value = values?.[field];
  return typeof value === 'number' ? value : null;
}

/**
 * Progress toward a target, from the subject's starting point: the first
 * logged value of the metric is 0%, the target is 100%. Direction falls out
 * of the formula (works for losing weight and gaining muscle alike).
 * Null when there is no baseline yet or the baseline already equals the
 * target (nothing to progress through).
 */
export function goalProgress(
  baseline: number | null,
  current: number | null,
  target: number,
): number | null {
  if (baseline == null || current == null || baseline === target) return null;
  return clamp01((baseline - current) / (baseline - target));
}
