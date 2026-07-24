import { describe, expect, it } from 'vitest';
import {
  GOAL_METRIC_KEYS,
  goalBodySchema,
  goalParamsSchema,
  goalTargetError,
} from '../src/schemas/goal.schema.js';

describe('goalParamsSchema', () => {
  it('accepts every published metric key', () => {
    for (const metricKey of GOAL_METRIC_KEYS) {
      expect(goalParamsSchema.safeParse({ id: 'ana', metricKey }).success).toBe(true);
    }
  });

  it('rejects unknown metrics', () => {
    const result = goalParamsSchema.safeParse({ id: 'ana', metricKey: 'shoeSize' });
    expect(result.success).toBe(false);
  });

  it('disambiguates grouped keys (both pantorrillas exist, unprefixed does not)', () => {
    expect(goalParamsSchema.safeParse({ id: 'a', metricKey: 'circ.pantorrilla' }).success).toBe(true);
    expect(goalParamsSchema.safeParse({ id: 'a', metricKey: 'pliegues.pantorrilla' }).success).toBe(true);
    expect(goalParamsSchema.safeParse({ id: 'a', metricKey: 'pantorrilla' }).success).toBe(false);
  });
});

describe('goalBodySchema', () => {
  it('requires a numeric target and normalizes a missing dueDate to null', () => {
    const parsed = goalBodySchema.parse({ targetValue: 65 });
    expect(parsed).toEqual({ targetValue: 65, dueDate: null });
  });

  it('accepts a valid dueDate and rejects a malformed one', () => {
    expect(goalBodySchema.parse({ targetValue: 65, dueDate: '2026-12-31' }).dueDate).toBe('2026-12-31');
    expect(goalBodySchema.safeParse({ targetValue: 65, dueDate: '2026-02-31' }).success).toBe(false);
  });

  it('rejects non-numeric targets', () => {
    expect(goalBodySchema.safeParse({ targetValue: 'sixty' }).success).toBe(false);
    expect(goalBodySchema.safeParse({}).success).toBe(false);
  });
});

describe('goalTargetError', () => {
  it('applies the plausibility bounds of each key family', () => {
    expect(goalTargetError('pesoKg', 70)).toBeNull();
    expect(goalTargetError('pesoKg', 600)).toMatch(/between 0 and 500/);
    expect(goalTargetError('grasaPct', 101)).toMatch(/between 0 and 100/);
    expect(goalTargetError('pliegues.tricep', 250)).toMatch(/between 0 and 200/);
    expect(goalTargetError('diametros.humeral', 61)).toMatch(/between 0 and 60/);
    expect(goalTargetError('circ.cintura', 80)).toBeNull();
  });
});
