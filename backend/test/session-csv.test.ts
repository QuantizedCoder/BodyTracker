import { describe, expect, it } from 'vitest';
import { FLAT_SESSION_COLUMNS, sessionsToCsv, sessionToFlatRecord } from '../src/utils/session-csv.js';
import type { MeasurementSessionJson } from '../src/types/index.js';

const session: MeasurementSessionJson = {
  date: '2026-07-01',
  pesoKg: 72.5,
  estaturaCm: 170,
  grasaPct: 24.1,
  musculoPct: 33.2,
  masaVisceralPct: null,
  masaOseaPct: 4.1,
  circ: {
    brazo: 30.5, brazoContraido: null, cintura: 82, abdomen: 88,
    cadera: 99, musloSuperior: null, musloInferior: null, pantorrilla: 36.5,
  },
  pliegues: {
    tricep: 18, bicep: null, subescapular: 20, crestaIliaca: null,
    supraespinal: null, abdominal: 25, muslo: null, pantorrilla: 14,
  },
  diametros: { humeral: 6.5, femoral: 9.1, bioestiloideo: null },
  somatotype: { endomorfia: 5.2, mesomorfia: 4.1, ectomorfia: 1.6 },
};

describe('sessionToFlatRecord', () => {
  it('flattens nested groups into prefixed columns', () => {
    const record = sessionToFlatRecord(session);
    expect(record.date).toBe('2026-07-01');
    expect(record.circBrazo).toBe(30.5);
    expect(record.plieguePantorrilla).toBe(14);
    expect(record.circPantorrilla).toBe(36.5);
    expect(record.diametroHumeral).toBe(6.5);
    expect(record.endomorfia).toBe(5.2);
  });

  it('keeps nulls as nulls (blank cells, never 0)', () => {
    const record = sessionToFlatRecord(session);
    expect(record.masaVisceralPct).toBeNull();
    expect(record.circBrazoContraido).toBeNull();
  });

  it('maps a missing somatotype group to null columns', () => {
    const { somatotype: _ignored, ...rest } = session;
    const record = sessionToFlatRecord(rest);
    expect(record.endomorfia).toBeNull();
    expect(record.mesomorfia).toBeNull();
    expect(record.ectomorfia).toBeNull();
  });
});

describe('sessionsToCsv', () => {
  it('emits a header plus one line per session, blanks for nulls', () => {
    const csv = sessionsToCsv([session]);
    const [header, line, trailer] = csv.split('\n');
    expect(header).toBe(FLAT_SESSION_COLUMNS.join(','));
    expect(header!.startsWith('date,pesoKg,estaturaCm')).toBe(true);
    const cells = line!.split(',');
    expect(cells).toHaveLength(FLAT_SESSION_COLUMNS.length);
    expect(cells[0]).toBe('2026-07-01');
    // masaVisceralPct (index 4 after date) is null → empty cell
    expect(cells[FLAT_SESSION_COLUMNS.indexOf('masaVisceralPct')]).toBe('');
    expect(trailer).toBe(''); // trailing newline
  });

  it('handles an empty session list', () => {
    expect(sessionsToCsv([])).toBe(FLAT_SESSION_COLUMNS.join(',') + '\n');
  });
});
