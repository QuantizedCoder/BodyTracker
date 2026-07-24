import { describe, expect, it } from 'vitest';
import {
  GOAL_METRIC_GROUPS,
  goalLabelKey,
  goalMetricValue,
  goalProgress,
} from '../src/lib/domain/goals';
import { computeDerived } from '../src/lib/domain/metrics';
import type { MeasurementSession } from '../src/types';

const base: MeasurementSession = {
  date: '2026-07-01',
  pesoKg: 80,
  estaturaCm: 170,
  grasaPct: 30,
  musculoPct: 32,
  masaVisceralPct: null,
  masaOseaPct: null,
  circ: {
    brazo: null, brazoContraido: null, cintura: 90, abdomen: null,
    cadera: 100, musloSuperior: null, musloInferior: null, pantorrilla: 37,
  },
  pliegues: {
    tricep: 20, bicep: null, subescapular: null, crestaIliaca: null,
    supraespinal: null, abdominal: null, muslo: null, pantorrilla: 12,
  },
  diametros: { humeral: null, femoral: null, bioestiloideo: null },
};

describe('goalMetricValue', () => {
  const session = computeDerived(base);

  it('reads top-level and derived metrics', () => {
    expect(goalMetricValue(session, 'pesoKg')).toBe(80);
    expect(goalMetricValue(session, 'imc')).toBeCloseTo(80 / 1.7 ** 2, 4);
    expect(goalMetricValue(session, 'masaMagraKg')).toBeCloseTo(56, 4);
  });

  it('reads grouped metrics via their prefix and keeps the two pantorrillas apart', () => {
    expect(goalMetricValue(session, 'circ.cintura')).toBe(90);
    expect(goalMetricValue(session, 'circ.pantorrilla')).toBe(37);
    expect(goalMetricValue(session, 'pliegues.pantorrilla')).toBe(12);
  });

  it('returns null for missing values and unknown keys', () => {
    expect(goalMetricValue(session, 'circ.abdomen')).toBeNull();
    expect(goalMetricValue(session, 'nonsense')).toBeNull();
    expect(goalMetricValue(null, 'pesoKg')).toBeNull();
  });
});

describe('goalProgress', () => {
  it('handles decreasing targets (fat loss)', () => {
    expect(goalProgress(30, 27, 24)).toBeCloseTo(0.5);
    expect(goalProgress(30, 24, 24)).toBe(1);
    expect(goalProgress(30, 32, 24)).toBe(0); // moved away → clamped
  });

  it('handles increasing targets (muscle gain)', () => {
    expect(goalProgress(32, 34, 36)).toBeCloseTo(0.5);
    expect(goalProgress(32, 37, 36)).toBe(1); // overshoot clamps to done
  });

  it('is null without a baseline or when baseline equals target', () => {
    expect(goalProgress(null, 27, 24)).toBeNull();
    expect(goalProgress(30, null, 24)).toBeNull();
    expect(goalProgress(24, 24, 24)).toBeNull();
  });
});

describe('goal metric vocabulary', () => {
  it('label keys strip the group prefix', () => {
    expect(goalLabelKey('circ.cintura')).toBe('cintura');
    expect(goalLabelKey('pesoKg')).toBe('pesoKg');
  });

  it('matches the backend key list shape (26 keys, no duplicates)', () => {
    const keys = GOAL_METRIC_GROUPS.flatMap((g) => g.keys);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
  });
});
