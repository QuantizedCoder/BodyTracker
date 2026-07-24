import { describe, expect, it } from 'vitest';
import { sessionPatchSchema } from '../src/schemas/session.schema.js';
import { sessionPatchToColumns } from '../src/repositories/measurement.mapper.js';

describe('sessionPatchSchema', () => {
  it('keeps absent fields absent (they must not be clobbered to null)', () => {
    const parsed = sessionPatchSchema.parse({ pesoKg: 71.2 });
    expect(parsed.pesoKg).toBe(71.2);
    expect('grasaPct' in parsed && parsed.grasaPct !== undefined).toBe(false);
    expect(parsed.circ).toBeUndefined();
  });

  it('distinguishes explicit null / empty string (clear) from absent', () => {
    const parsed = sessionPatchSchema.parse({ grasaPct: null, musculoPct: '' });
    expect(parsed.grasaPct).toBeNull();
    expect(parsed.musculoPct).toBeNull();
    expect(parsed.pesoKg).toBeUndefined();
  });

  it('patches a single field inside a group without touching siblings', () => {
    const parsed = sessionPatchSchema.parse({ circ: { cintura: '82.5' } });
    expect(parsed.circ).toEqual({ cintura: 82.5 });
  });

  it('applies the same bounds as the full schema', () => {
    expect(sessionPatchSchema.safeParse({ pesoKg: 501 }).success).toBe(false);
    expect(sessionPatchSchema.safeParse({ pliegues: { tricep: 201 } }).success).toBe(false);
  });

  it('rejects an empty patch', () => {
    expect(sessionPatchSchema.safeParse({}).success).toBe(false);
    expect(sessionPatchSchema.safeParse({ circ: {} }).success).toBe(false);
  });
});

describe('sessionPatchToColumns', () => {
  it('emits only the columns the patch mentions', () => {
    const parsed = sessionPatchSchema.parse({ pesoKg: 71.2, circ: { cintura: 82 }, grasaPct: null });
    const columns = sessionPatchToColumns(parsed);
    expect(columns).toEqual({ pesoKg: 71.2, circCintura: 82, grasaPct: null });
  });

  it('maps group fields to their prefixed columns', () => {
    const parsed = sessionPatchSchema.parse({
      pliegues: { pantorrilla: 12 },
      circ: { pantorrilla: 36 },
      diametros: { bioestiloideo: 5.5 },
      somatotype: { endomorfia: 4.2 },
    });
    expect(sessionPatchToColumns(parsed)).toEqual({
      plieguePantorrilla: 12,
      circPantorrilla: 36,
      diametroBioestiloideo: 5.5,
      endomorfia: 4.2,
    });
  });
});
