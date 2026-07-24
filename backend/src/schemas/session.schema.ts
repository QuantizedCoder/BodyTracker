import { z } from 'zod';

/**
 * Measurement-session write schema. Bounds are the legacy plausibility table:
 * wide enough to never reject a real reading, tight enough to reject garbage
 * and values that would overflow the NUMERIC column precision.
 *
 * Blank ('' / null / missing) always maps to SQL NULL — the API never guesses
 * a default. Strings are accepted and coerced for legacy-client compatibility.
 */

const BOUNDS = {
  pesoKg: [0, 500], //     kg
  estaturaCm: [0, 300], // cm
  pct: [0, 100], //        any percentage
  circ: [0, 500], //       cm
  pliegue: [0, 200], //    mm
  diametro: [0, 60], //    cm
  somatotype: [0, 30], //  component score
} as const;

function bounded(label: string, [min, max]: readonly [number, number]) {
  return z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((raw, ctx): number | null => {
      if (raw == null || raw === '') return null;
      const n = Number(raw);
      if (!Number.isFinite(n) || n < min || n > max) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${label} must be a number between ${min} and ${max}`,
        });
        return z.NEVER;
      }
      return n;
    });
}

function group<T extends z.ZodRawShape>(shape: T) {
  const obj = z.object(shape).partial();
  return obj
    .nullish()
    .transform((v): z.output<typeof obj> => v ?? ({} as z.output<typeof obj>));
}

/** Same coercion as `bounded`, but an *absent* field stays absent (PATCH:
 *  "not provided" must be distinguishable from "clear to NULL"). */
function boundedPatch(label: string, range: readonly [number, number]) {
  return bounded(label, range).optional();
}

function patchGroup<T extends z.ZodRawShape>(shape: T) {
  return z.object(shape).partial().optional();
}

export const sessionBodySchema = z.object({
  pesoKg: bounded('pesoKg', BOUNDS.pesoKg),
  estaturaCm: bounded('estaturaCm', BOUNDS.estaturaCm),
  grasaPct: bounded('grasaPct', BOUNDS.pct),
  musculoPct: bounded('musculoPct', BOUNDS.pct),
  masaVisceralPct: bounded('masaVisceralPct', BOUNDS.pct),
  masaOseaPct: bounded('masaOseaPct', BOUNDS.pct),
  circ: group({
    brazo: bounded('brazo', BOUNDS.circ),
    brazoContraido: bounded('brazoContraido', BOUNDS.circ),
    cintura: bounded('cintura', BOUNDS.circ),
    abdomen: bounded('abdomen', BOUNDS.circ),
    cadera: bounded('cadera', BOUNDS.circ),
    musloSuperior: bounded('musloSuperior', BOUNDS.circ),
    musloInferior: bounded('musloInferior', BOUNDS.circ),
    pantorrilla: bounded('pantorrilla', BOUNDS.circ),
  }),
  pliegues: group({
    tricep: bounded('tricep', BOUNDS.pliegue),
    bicep: bounded('bicep', BOUNDS.pliegue),
    subescapular: bounded('subescapular', BOUNDS.pliegue),
    crestaIliaca: bounded('crestaIliaca', BOUNDS.pliegue),
    supraespinal: bounded('supraespinal', BOUNDS.pliegue),
    abdominal: bounded('abdominal', BOUNDS.pliegue),
    muslo: bounded('muslo', BOUNDS.pliegue),
    pantorrilla: bounded('pantorrilla', BOUNDS.pliegue),
  }),
  diametros: group({
    humeral: bounded('humeral', BOUNDS.diametro),
    femoral: bounded('femoral', BOUNDS.diametro),
    bioestiloideo: bounded('bioestiloideo', BOUNDS.diametro),
  }),
  somatotype: group({
    endomorfia: bounded('endomorfia', BOUNDS.somatotype),
    mesomorfia: bounded('mesomorfia', BOUNDS.somatotype),
    ectomorfia: bounded('ectomorfia', BOUNDS.somatotype),
  }),
});

export type SessionBody = z.infer<typeof sessionBodySchema>;

/**
 * PATCH variant: every field is optional and *absent means untouched* —
 * only the provided keys are written. An explicit null / '' clears a value
 * to SQL NULL, same coercion and bounds as the full upsert schema.
 */
export const sessionPatchSchema = z
  .object({
    pesoKg: boundedPatch('pesoKg', BOUNDS.pesoKg),
    estaturaCm: boundedPatch('estaturaCm', BOUNDS.estaturaCm),
    grasaPct: boundedPatch('grasaPct', BOUNDS.pct),
    musculoPct: boundedPatch('musculoPct', BOUNDS.pct),
    masaVisceralPct: boundedPatch('masaVisceralPct', BOUNDS.pct),
    masaOseaPct: boundedPatch('masaOseaPct', BOUNDS.pct),
    circ: patchGroup({
      brazo: bounded('brazo', BOUNDS.circ),
      brazoContraido: bounded('brazoContraido', BOUNDS.circ),
      cintura: bounded('cintura', BOUNDS.circ),
      abdomen: bounded('abdomen', BOUNDS.circ),
      cadera: bounded('cadera', BOUNDS.circ),
      musloSuperior: bounded('musloSuperior', BOUNDS.circ),
      musloInferior: bounded('musloInferior', BOUNDS.circ),
      pantorrilla: bounded('pantorrilla', BOUNDS.circ),
    }),
    pliegues: patchGroup({
      tricep: bounded('tricep', BOUNDS.pliegue),
      bicep: bounded('bicep', BOUNDS.pliegue),
      subescapular: bounded('subescapular', BOUNDS.pliegue),
      crestaIliaca: bounded('crestaIliaca', BOUNDS.pliegue),
      supraespinal: bounded('supraespinal', BOUNDS.pliegue),
      abdominal: bounded('abdominal', BOUNDS.pliegue),
      muslo: bounded('muslo', BOUNDS.pliegue),
      pantorrilla: bounded('pantorrilla', BOUNDS.pliegue),
    }),
    diametros: patchGroup({
      humeral: bounded('humeral', BOUNDS.diametro),
      femoral: bounded('femoral', BOUNDS.diametro),
      bioestiloideo: bounded('bioestiloideo', BOUNDS.diametro),
    }),
    somatotype: patchGroup({
      endomorfia: bounded('endomorfia', BOUNDS.somatotype),
      mesomorfia: bounded('mesomorfia', BOUNDS.somatotype),
      ectomorfia: bounded('ectomorfia', BOUNDS.somatotype),
    }),
  })
  .refine(
    (body) =>
      Object.values(body).some(
        (v) => v !== undefined && (typeof v !== 'object' || v === null || Object.keys(v).length > 0),
      ),
    { message: 'patch body must contain at least one field' },
  );

export type SessionPatch = z.infer<typeof sessionPatchSchema>;

/** Bulk import: an array of full session bodies, each carrying its date. */
export const importBodySchema = z.object({
  sessions: z
    .array(z.record(z.unknown()))
    .min(1, 'sessions must contain at least one row')
    .max(1000, 'imports are limited to 1000 sessions per request'),
});

export const exportQuerySchema = z.object({
  format: z.enum(['csv', 'json']).default('json'),
});

