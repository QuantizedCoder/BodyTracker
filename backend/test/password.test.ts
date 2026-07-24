import { describe, it, expect } from 'vitest';
import crypto from 'node:crypto';
import {
  hashPassword,
  verifyPassword,
  verifyDummyPassword,
  passwordPolicyError,
  hashToken,
  generateSessionToken,
  PASSWORD_MIN_LENGTH,
} from '../src/utils/password.js';

describe('password hashing', () => {
  it('round-trips a password', () => {
    const hash = hashPassword('correct horse battery staple');
    expect(verifyPassword('correct horse battery staple', hash)).toBe(true);
    expect(verifyPassword('wrong password', hash)).toBe(false);
  });

  it('produces the legacy salt:hash format', () => {
    const hash = hashPassword('some-password-123');
    const [salt, digest] = hash.split(':');
    expect(salt).toMatch(/^[0-9a-f]{32}$/);
    expect(digest).toMatch(/^[0-9a-f]{128}$/);
  });

  it('verifies hashes produced by the legacy backend algorithm', () => {
    // Reimplementation of the legacy hashPassword() — existing app_user rows
    // must keep working without a reset.
    const salt = crypto.randomBytes(16).toString('hex');
    const legacyHash = `${salt}:${crypto.scryptSync('legacy-user-password', salt, 64).toString('hex')}`;
    expect(verifyPassword('legacy-user-password', legacyHash)).toBe(true);
    expect(verifyPassword('not-the-password', legacyHash)).toBe(false);
  });

  it('rejects malformed stored hashes without throwing', () => {
    expect(verifyPassword('anything', null)).toBe(false);
    expect(verifyPassword('anything', '')).toBe(false);
    expect(verifyPassword('anything', 'no-colon-here')).toBe(false);
  });

  it('dummy verification always fails (timing equalization)', () => {
    expect(verifyDummyPassword('any-password')).toBe(false);
  });
});

describe('password policy', () => {
  it('rejects short passwords', () => {
    expect(passwordPolicyError('short')).toContain(String(PASSWORD_MIN_LENGTH));
  });

  it('rejects known-weak passwords regardless of case', () => {
    expect(passwordPolicyError('admin1234567')).toBe('password is too common');
    expect(passwordPolicyError('ADMIN1234567')).toBe('password is too common');
  });

  it('accepts a long, uncommon password', () => {
    expect(passwordPolicyError('a-long-and-unusual-passphrase')).toBeNull();
  });
});

describe('session tokens', () => {
  it('generates 256-bit hex tokens', () => {
    expect(generateSessionToken()).toMatch(/^[0-9a-f]{64}$/);
  });

  it('hashes tokens with sha256', () => {
    const token = 'abc';
    expect(hashToken(token)).toBe(crypto.createHash('sha256').update(token).digest('hex'));
  });
});
