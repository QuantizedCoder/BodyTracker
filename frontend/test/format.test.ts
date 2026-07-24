import { describe, it, expect, beforeEach } from 'vitest';
import { fmt, formatDateDisplay, formatDateShort, normalize, setFormatLocale } from '../src/lib/format';
import { parseOptionalNumber, numericField } from '../src/lib/validation';

describe('fmt', () => {
  beforeEach(() => setFormatLocale('en'));

  it('formats with fixed decimals', () => {
    expect(fmt(19.8, 2)).toBe('19.80');
    expect(fmt(80, 1)).toBe('80.0');
  });
  it('is locale-aware: Spanish uses a decimal comma, no grouping', () => {
    setFormatLocale('es');
    expect(fmt(19.8, 2)).toBe('19,80');
    expect(fmt(1234.5, 1)).toBe('1234,5');
    setFormatLocale('en');
    expect(fmt(19.8, 2)).toBe('19.80');
    expect(fmt(1234.5, 1)).toBe('1234.5');
  });
  it('renders missing values as an em dash', () => {
    expect(fmt(null, 1)).toBe('—');
    expect(fmt(undefined, 1)).toBe('—');
    expect(fmt(Infinity, 1)).toBe('—');
  });
});

describe('date display', () => {
  it('DD/MM/YYYY and DD/MM', () => {
    expect(formatDateDisplay('2026-06-30')).toBe('30/06/2026');
    expect(formatDateShort('2026-06-30')).toBe('30/06');
  });
});

describe('normalize', () => {
  it('clamps into [0,1]', () => {
    expect(normalize(24, 8, 40)).toBeCloseTo(0.5);
    expect(normalize(-5, 8, 40)).toBe(0);
    expect(normalize(99, 8, 40)).toBe(1);
  });
});

describe('form field parsing', () => {
  it('blank means null, numbers pass through', () => {
    expect(parseOptionalNumber('')).toBeNull();
    expect(parseOptionalNumber('  ')).toBeNull();
    expect(parseOptionalNumber('80.5')).toBe(80.5);
    expect(parseOptionalNumber('abc')).toBeNull();
  });

  it('numericField accepts blank and in-range, rejects out-of-range', () => {
    const field = numericField([0, 500]);
    expect(field.safeParse('').success).toBe(true);
    expect(field.safeParse('80.5').success).toBe(true);
    expect(field.safeParse('9999').success).toBe(false);
    expect(field.safeParse('abc').success).toBe(false);
  });
});
