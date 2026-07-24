import { describe, it, expect } from 'vitest';
import { slugify } from '../src/utils/slugify.js';

describe('slugify', () => {
  it('lowercases, strips accents, and hyphenates', () => {
    expect(slugify('María Pérez')).toBe('maria-perez');
    expect(slugify('  Alex  Demo  ')).toBe('alex-demo');
    expect(slugify('José Ángel Núñez')).toBe('jose-angel-nunez');
  });

  it('falls back to "subject" when nothing usable remains', () => {
    expect(slugify('¿¿¿')).toBe('subject');
    expect(slugify('')).toBe('subject');
  });
});
