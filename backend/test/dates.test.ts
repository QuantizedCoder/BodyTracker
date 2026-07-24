import { describe, it, expect } from 'vitest';
import { toIsoDate, isoDateToUtc, isValidIsoDate } from '../src/utils/dates.js';

describe('date helpers', () => {
  it('round-trips ISO dates with no timezone drift', () => {
    for (const date of ['2026-01-01', '2026-06-30', '1996-08-05', '2000-02-29']) {
      expect(toIsoDate(isoDateToUtc(date))).toBe(date);
    }
  });

  it('accepts real calendar dates only', () => {
    expect(isValidIsoDate('2026-06-30')).toBe(true);
    expect(isValidIsoDate('2026-02-31')).toBe(false); // not a real date
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30/06/2026')).toBe(false);
    expect(isValidIsoDate('2026-6-30')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
    expect(isValidIsoDate("2026-06-30'; DROP TABLE session;--")).toBe(false);
  });
});
