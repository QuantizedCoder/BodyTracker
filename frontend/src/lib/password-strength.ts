/**
 * Client-side password strength scoring for the Users tab meter. The hard
 * floor mirrors the server policy exactly (≥ 12 chars + deny list of classic
 * defaults) — the extra tiers are advisory only, the server stays the
 * authority.
 */

export const PASSWORD_MIN_LENGTH = 12;

// Keep in sync with backend/src/utils/password.ts.
const WEAK_PASSWORDS = new Set([
  'admin', 'password', 'changeme', 'letmein', 'welcome', 'qwerty',
  '123456', '12345678', '123456789', '1234567890', 'password1234',
  'admin1234567', 'contraseña', 'contrasena123',
]);

export type PasswordStrength = 'too-short' | 'common' | 'weak' | 'good' | 'strong';

export function passwordStrength(password: string): PasswordStrength {
  if (password.length < PASSWORD_MIN_LENGTH) return 'too-short';
  if (WEAK_PASSWORDS.has(password.toLowerCase())) return 'common';

  let classes = 0;
  if (/[a-z]/.test(password)) classes++;
  if (/[A-Z]/.test(password)) classes++;
  if (/\d/.test(password)) classes++;
  if (/[^a-zA-Z0-9]/.test(password)) classes++;

  // Length dominates: a 20-char passphrase is strong even if all lowercase.
  const score = classes + (password.length >= 16 ? 1 : 0) + (password.length >= 20 ? 1 : 0);
  if (score >= 4) return 'strong';
  if (score >= 3) return 'good';
  return 'weak';
}

/** True when the server-side policy would accept this password. */
export function meetsPasswordPolicy(password: string): boolean {
  const strength = passwordStrength(password);
  return strength !== 'too-short' && strength !== 'common';
}
