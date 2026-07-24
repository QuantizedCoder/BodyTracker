import { describe, it, expect } from 'vitest';
import { classify, computeDelta, computeDerived, getAge } from '../src/lib/domain/metrics';
import { somatoInterpretation, somatoPoint } from '../src/lib/domain/somatotype';
import type { MeasurementSession } from '../src/types';

const emptyGroups = {
  circ: {
    brazo: null, brazoContraido: null, cintura: null, abdomen: null,
    cadera: null, musloSuperior: null, musloInferior: null, pantorrilla: null,
  },
  pliegues: {
    tricep: null, bicep: null, subescapular: null, crestaIliaca: null,
    supraespinal: null, abdominal: null, muslo: null, pantorrilla: null,
  },
  diametros: { humeral: null, femoral: null, bioestiloideo: null },
};

function session(overrides: Partial<MeasurementSession>): MeasurementSession {
  return {
    date: '2026-06-30',
    pesoKg: null, estaturaCm: null, grasaPct: null, musculoPct: null,
    masaVisceralPct: null, masaOseaPct: null,
    ...emptyGroups,
    ...overrides,
  };
}

describe('computeDerived', () => {
  it('derives BMI, kg masses and lean mass (legacy formulas)', () => {
    // Alex Demo, 2026-06-30 seed session
    const derived = computeDerived(
      session({
        pesoKg: 80, estaturaCm: 175, grasaPct: 19.8, musculoPct: 43.8,
        masaVisceralPct: 24, masaOseaPct: 14.1,
        circ: { ...emptyGroups.circ, cintura: 86.5, cadera: 99 },
      }),
    );
    expect(derived.imc).toBeCloseTo(80 / 1.75 ** 2, 6);
    expect(derived.grasaKg).toBeCloseTo(15.84, 2);
    expect(derived.musculoKg).toBeCloseTo(35.04, 2);
    expect(derived.masaMagraKg).toBeCloseTo(64.16, 2);
    expect(derived.icc).toBeCloseTo(86.5 / 99, 6);
    expect(derived.ice).toBeCloseTo(86.5 / 175, 6);
  });

  it('propagates null instead of computing with 0 (legacy bug, fixed)', () => {
    const derived = computeDerived(session({ pesoKg: 80 })); // no height, no fat %
    expect(derived.imc).toBeNull();
    expect(derived.grasaKg).toBeNull();
    expect(derived.masaMagraKg).toBeNull();
    expect(derived.icc).toBeNull();
  });
});

describe('getAge', () => {
  it('counts full years only', () => {
    expect(getAge('1993-04-12', '2026-06-30')).toBe(33);
    expect(getAge('1993-04-12', '2026-04-11')).toBe(32); // day before birthday
    expect(getAge('1993-04-12', '2026-04-12')).toBe(33); // on the birthday
  });
});

describe('classify', () => {
  it('places values in the correct band with index metadata', () => {
    expect(classify('imc', 22)).toMatchObject({ en: 'Normal', tone: 'good', bandIndex: 1, bandCount: 4 });
    expect(classify('imc', 35)).toMatchObject({ en: 'Obese', tone: 'bad' });
    expect(classify('grasaPct', 19.8)).toMatchObject({ en: 'Athletic', tone: 'good' });
    expect(classify('musculoPct', 43.8)).toMatchObject({ en: 'Acceptable', tone: 'warn' });
  });

  it('band edges are inclusive on max (value <= max)', () => {
    expect(classify('imc', 24.9)?.en).toBe('Normal');
    expect(classify('imc', 24.91)?.en).toBe('Overweight');
  });

  it('returns null for unknown metrics or missing values', () => {
    expect(classify('pesoKg', 80)).toBeNull();
    expect(classify('imc', null)).toBeNull();
  });
});

describe('computeDelta', () => {
  it('colors by direction: down-is-good metrics', () => {
    expect(computeDelta(18, 20, 'down')).toMatchObject({ arrow: 'down', tone: 'good' });
    expect(computeDelta(22, 20, 'down')).toMatchObject({ arrow: 'up', tone: 'bad' });
  });
  it('colors by direction: up-is-good metrics', () => {
    expect(computeDelta(45, 44, 'up')).toMatchObject({ arrow: 'up', tone: 'good' });
  });
  it('neutral metrics never carry a judgment', () => {
    expect(computeDelta(80, 82, 'neutral')).toMatchObject({ arrow: 'down', tone: 'neutral' });
  });
  it('flat within epsilon', () => {
    expect(computeDelta(80, 80.00005, 'down')).toMatchObject({ arrow: 'flat', tone: 'neutral' });
  });
  it('null when either side is missing', () => {
    expect(computeDelta(null, 80, 'down')).toBeNull();
    expect(computeDelta(80, null, 'down')).toBeNull();
  });
});

describe('somatotype', () => {
  it('projects the triplet onto the somatochart plane', () => {
    const s = session({ somatotype: { endomorfia: 3.5271, mesomorfia: 4.7938, ectomorfia: 1.6402 } });
    const point = somatoPoint(s)!;
    expect(point.x).toBeCloseTo(1.6402 - 3.5271, 6);
    expect(point.y).toBeCloseTo(2 * 4.7938 - (3.5271 + 1.6402), 6);
  });

  it('interprets a dominant component', () => {
    expect(somatoInterpretation(6.2, 3.8, 0.9, 'en')).toContain('store more body fat');
    expect(somatoInterpretation(6.2, 3.8, 0.9, 'es')).toContain('acumular más grasa');
  });

  it('interprets a leading pair and a balanced triplet', () => {
    expect(somatoInterpretation(4.0, 4.5, 1.0, 'en')).toContain('strong build');
    expect(somatoInterpretation(3.0, 3.5, 2.8, 'en')).toContain('balanced build');
  });

  it('returns null when a component is missing', () => {
    expect(somatoInterpretation(null, 4, 2, 'en')).toBeNull();
  });
});
