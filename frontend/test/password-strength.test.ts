import { describe, expect, it } from 'vitest';
import { meetsPasswordPolicy, passwordStrength } from '../src/lib/password-strength';

describe('passwordStrength', () => {
  it('flags anything under 12 characters', () => {
    expect(passwordStrength('')).toBe('too-short');
    expect(passwordStrength('short')).toBe('too-short');
    expect(passwordStrength('elevenchars')).toBe('too-short');
  });

  it('flags deny-listed passwords even at valid length', () => {
    expect(passwordStrength('password1234')).toBe('common');
    expect(passwordStrength('admin1234567')).toBe('common');
    expect(passwordStrength('PASSWORD1234')).toBe('common'); // case-insensitive
  });

  it('scores low-variety minimum-length passwords as weak', () => {
    expect(passwordStrength('aaaaaaaaaaaa')).toBe('weak'); // 12 lowercase
    expect(passwordStrength('111111111111')).toBe('weak');
  });

  it('scores mixed-class or long passwords higher', () => {
    expect(passwordStrength('abcdefgh1234')).toBe('weak'); // 2 classes, 12 chars
    expect(passwordStrength('Abcdefgh1234')).toBe('good'); // 3 classes
    expect(passwordStrength('Abcdefgh1234!')).toBe('strong'); // 4 classes
    expect(passwordStrength('correcthorsebatterystaple')).toBe('good'); // long passphrase
  });

  it('meetsPasswordPolicy mirrors the server floor', () => {
    expect(meetsPasswordPolicy('elevenchars')).toBe(false);
    expect(meetsPasswordPolicy('password1234')).toBe(false);
    expect(meetsPasswordPolicy('aaaaaaaaaaaa')).toBe(true); // weak but allowed
  });
});
