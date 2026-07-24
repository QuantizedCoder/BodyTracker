import { describe, it, expect } from 'vitest';
import { sessionBodySchema } from '../src/schemas/session.schema.js';

describe('sessionBodySchema', () => {
  it('parses a full valid body', () => {
    const parsed = sessionBodySchema.parse({
      pesoKg: 80,
      estaturaCm: 175,
      grasaPct: 19.8,
      musculoPct: 43.8,
      masaVisceralPct: 24,
      masaOseaPct: 14.1,
      circ: { brazo: 33, cintura: 86.5 },
      pliegues: { tricep: 10 },
      diametros: { humeral: 7, femoral: 9.6, bioestiloideo: 5.6 },
      somatotype: { endomorfia: 3.53, mesomorfia: 4.79, ectomorfia: 1.64 },
    });
    expect(parsed.pesoKg).toBe(80);
    expect(parsed.circ.brazo).toBe(33);
    expect(parsed.somatotype.mesomorfia).toBe(4.79);
  });

  it('maps blank and missing fields to null, never 0', () => {
    const parsed = sessionBodySchema.parse({ pesoKg: '', circ: { brazo: null } });
    expect(parsed.pesoKg).toBeNull();
    expect(parsed.estaturaCm).toBeNull();
    expect(parsed.circ.brazo).toBeNull();
    expect(parsed.pliegues).toEqual({});
  });

  it('coerces numeric strings (legacy client compatibility)', () => {
    const parsed = sessionBodySchema.parse({ pesoKg: '80.5' });
    expect(parsed.pesoKg).toBe(80.5);
  });

  it('rejects out-of-range values with the legacy message shape', () => {
    const result = sessionBodySchema.safeParse({ pesoKg: 9999 });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe('pesoKg must be a number between 0 and 500');
    }
  });

  it('rejects NaN and non-numeric garbage', () => {
    expect(sessionBodySchema.safeParse({ grasaPct: 'abc' }).success).toBe(false);
    expect(sessionBodySchema.safeParse({ grasaPct: NaN }).success).toBe(false);
  });

  it('enforces per-group bounds', () => {
    expect(sessionBodySchema.safeParse({ pliegues: { tricep: 250 } }).success).toBe(false);
    expect(sessionBodySchema.safeParse({ diametros: { humeral: 70 } }).success).toBe(false);
    expect(sessionBodySchema.safeParse({ somatotype: { endomorfia: 31 } }).success).toBe(false);
    expect(sessionBodySchema.safeParse({ grasaPct: 101 }).success).toBe(false);
  });
});
