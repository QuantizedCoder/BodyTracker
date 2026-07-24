import { describe, expect, it } from 'vitest';
import { parseSessionsCsv } from '../src/lib/session-csv';

describe('parseSessionsCsv', () => {
  it('parses flat export columns back into nested session bodies', () => {
    const csv = [
      'date,pesoKg,grasaPct,circCintura,pliegueTricep,diametroHumeral,endomorfia',
      '2026-07-01,72.5,24.1,82,18,6.5,5.2',
      '2026-07-08,71.9,,81.5,,,',
    ].join('\n');
    const { sessions, errors } = parseSessionsCsv(csv);
    expect(errors).toEqual([]);
    expect(sessions).toHaveLength(2);
    expect(sessions[0]).toEqual({
      date: '2026-07-01',
      pesoKg: 72.5,
      grasaPct: 24.1,
      circ: { cintura: 82 },
      pliegues: { tricep: 18 },
      diametros: { humeral: 6.5 },
      somatotype: { endomorfia: 5.2 },
    });
    // Blank cells are omitted entirely (stored as NULL server-side).
    expect(sessions[1]).toEqual({ date: '2026-07-08', pesoKg: 71.9, circ: { cintura: 81.5 } });
  });

  it('rejects unknown columns', () => {
    const { sessions, errors } = parseSessionsCsv('date,shoeSize\n2026-07-01,42');
    expect(sessions).toEqual([]);
    expect(errors[0]).toMatch(/unknown column "shoeSize"/);
  });

  it('requires a date column and at least one data row', () => {
    expect(parseSessionsCsv('pesoKg\n72').errors[0]).toMatch(/date/);
    expect(parseSessionsCsv('date,pesoKg').errors[0]).toMatch(/data row/);
  });

  it('reports non-numeric cells and column-count mismatches with row numbers', () => {
    const bad = parseSessionsCsv('date,pesoKg\n2026-07-01,abc');
    expect(bad.sessions).toEqual([]);
    expect(bad.errors[0]).toMatch(/row 1: "abc" is not a number \(pesoKg\)/);

    const short = parseSessionsCsv('date,pesoKg\n2026-07-01');
    expect(short.errors[0]).toMatch(/row 1: expected 2 columns, got 1/);
  });

  it('handles CRLF line endings and trailing newlines', () => {
    const { sessions, errors } = parseSessionsCsv('date,pesoKg\r\n2026-07-01,72.5\r\n');
    expect(errors).toEqual([]);
    expect(sessions).toEqual([{ date: '2026-07-01', pesoKg: 72.5 }]);
  });
});
