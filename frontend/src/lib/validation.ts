import { z } from 'zod';

/**
 * Client-side measurement bounds — the same plausibility table the API
 * enforces, so the admin gets an inline error instead of a 400 round-trip.
 */
export const MEASUREMENT_BOUNDS = {
  pesoKg: [0, 500],
  estaturaCm: [0, 300],
  pct: [0, 100],
  circ: [0, 500],
  pliegue: [0, 200],
  diametro: [0, 60],
  somatotype: [0, 30],
} as const;

export type BoundsKey = keyof typeof MEASUREMENT_BOUNDS;

/** Optional numeric string within [min, max]; '' means "not measured". */
export function numericField([min, max]: readonly [number, number]) {
  return z.string().refine(
    (v) => {
      if (v.trim() === '') return true;
      const n = Number(v);
      return Number.isFinite(n) && n >= min && n <= max;
    },
    { message: `${min}–${max}` },
  );
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const isoDateField = z.string().regex(ISO_DATE_RE);

/** '' → null, otherwise the parsed number (never NaN). */
export function parseOptionalNumber(value: string): number | null {
  if (value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
