import crypto from 'node:crypto';

/**
 * Password hashing — byte-compatible with the legacy backend's
 * `salt:hash` scrypt format, so every existing account keeps working
 * without a reset.
 */

export const PASSWORD_MIN_LENGTH = 12;

// Length is the main defense; the deny list just catches classic defaults
// that length alone wouldn't.
const WEAK_PASSWORDS = new Set([
  'admin', 'password', 'changeme', 'letmein', 'welcome', 'qwerty',
  '123456', '12345678', '123456789', '1234567890', 'password1234',
  'admin1234567', 'contraseña', 'contrasena123',
]);

export function passwordPolicyError(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `password must be at least ${PASSWORD_MIN_LENGTH} characters`;
  }
  if (WEAK_PASSWORDS.has(password.toLowerCase())) {
    return 'password is too common';
  }
  return null;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  const [salt, hash] = String(stored ?? '').split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

// Burns the same scrypt cost as a real verification. Used when the username
// doesn't exist, so response timing can't enumerate valid usernames.
const DUMMY_HASH = hashPassword(crypto.randomBytes(16).toString('hex'));

export function verifyDummyPassword(password: string): false {
  verifyPassword(password, DUMMY_HASH);
  return false;
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}
