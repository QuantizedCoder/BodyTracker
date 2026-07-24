import { z } from 'zod';
import { isoDateSchema } from './common.schema.js';

/**
 * Goal targets are keyed by the frontend's metric vocabulary: top-level keys
 * for basics/composition (including derived metrics like imc/masaMagraKg,
 * which are computed client-side but perfectly valid as targets), and
 * group-prefixed keys for the grouped measurements, so "circ.pantorrilla"
 * and "pliegues.pantorrilla" can't collide.
 */
export const GOAL_METRIC_KEYS = [
  'pesoKg',
  'imc',
  'grasaPct',
  'musculoPct',
  'masaVisceralPct',
  'masaOseaPct',
  'masaMagraKg',
  'circ.brazo',
  'circ.brazoContraido',
  'circ.cintura',
  'circ.abdomen',
  'circ.cadera',
  'circ.musloSuperior',
  'circ.musloInferior',
  'circ.pantorrilla',
  'pliegues.tricep',
  'pliegues.bicep',
  'pliegues.subescapular',
  'pliegues.crestaIliaca',
  'pliegues.supraespinal',
  'pliegues.abdominal',
  'pliegues.muslo',
  'pliegues.pantorrilla',
  'diametros.humeral',
  'diametros.femoral',
  'diametros.bioestiloideo',
] as const;

export type GoalMetricKey = (typeof GOAL_METRIC_KEYS)[number];

/** Plausibility bounds per key family — same table the session schema uses. */
function targetBounds(metricKey: GoalMetricKey): [number, number] {
  if (metricKey.startsWith('circ.')) return [0, 500];
  if (metricKey.startsWith('pliegues.')) return [0, 200];
  if (metricKey.startsWith('diametros.')) return [0, 60];
  if (metricKey === 'pesoKg' || metricKey === 'masaMagraKg') return [0, 500];
  if (metricKey === 'imc') return [0, 100];
  return [0, 100]; // percentages
}

export const goalMetricKeySchema = z.enum(GOAL_METRIC_KEYS, {
  errorMap: () => ({ message: 'unknown goal metric' }),
});

export const goalParamsSchema = z.object({
  id: z.string().min(1),
  metricKey: goalMetricKeySchema,
});

export const goalBodySchema = z.object({
  targetValue: z.number({ invalid_type_error: 'targetValue must be a number' }).finite(),
  dueDate: isoDateSchema.nullish().transform((v) => v ?? null),
});

export function goalTargetError(metricKey: GoalMetricKey, targetValue: number): string | null {
  const [min, max] = targetBounds(metricKey);
  if (targetValue < min || targetValue > max) {
    return `targetValue must be between ${min} and ${max}`;
  }
  return null;
}

export type GoalBody = z.infer<typeof goalBodySchema>;
