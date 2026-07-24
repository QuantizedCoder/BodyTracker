import { config } from '../config.js';
import { userRepository } from '../repositories/user.repository.js';
import { sessionTokenRepository } from '../repositories/session-token.repository.js';
import { loginRateLimiter } from './rate-limit.service.js';
import {
  generateSessionToken,
  hashPassword,
  hashToken,
  passwordPolicyError,
  verifyDummyPassword,
  verifyPassword,
} from '../utils/password.js';
import { TooManyRequestsError, UnauthorizedError } from '../utils/errors.js';
import type { AuthenticatedUser, Role } from '../types/index.js';

export interface LoginResult {
  user: AuthenticatedUser;
  token: string;
}

export const authService = {
  async login(username: string, password: string, ip: string): Promise<LoginResult> {
    const retryAfter = loginRateLimiter.retryAfter(ip, username);
    if (retryAfter > 0) {
      throw new TooManyRequestsError('too many attempts, try again later', retryAfter);
    }

    const user = await userRepository.findByUsername(username);
    // Unknown username still burns a full scrypt verification, so response
    // timing can't be used to enumerate valid usernames.
    const valid = user ? verifyPassword(password, user.passwordHash) : verifyDummyPassword(password);
    if (!user || !valid) {
      const lockedOut = loginRateLimiter.recordFailure(ip, username);
      if (lockedOut) console.warn(`[auth] login lockout engaged for ip=${ip} username=${username}`);
      throw new UnauthorizedError('invalid credentials');
    }
    loginRateLimiter.clearFailures(ip, username);

    const token = generateSessionToken();
    const expiresAt = new Date(Date.now() + config.sessionTtlMs);
    await sessionTokenRepository.create(user.id, hashToken(token), expiresAt);

    return {
      user: { id: user.id, username: user.username, role: user.role as Role, subjectId: user.subjectId },
      token,
    };
  },

  async logout(token: string | undefined): Promise<void> {
    if (!token) return;
    await sessionTokenRepository.deleteByTokenHash(hashToken(token));
  },

  /**
   * Resolves a session cookie to its user, sliding the expiry forward once
   * the session is past half its lifetime (active users stay logged in, an
   * abandoned cookie dies on schedule).
   */
  async resolveSession(token: string | undefined): Promise<AuthenticatedUser | null> {
    if (!token) return null;
    const session = await sessionTokenRepository.findActiveByTokenHash(hashToken(token));
    if (!session) return null;
    if (session.expiresAt.getTime() - Date.now() < config.sessionTtlMs / 2) {
      await sessionTokenRepository.updateExpiry(
        session.sessionId,
        new Date(Date.now() + config.sessionTtlMs),
      );
    }
    return session.user;
  },

  async purgeExpiredSessions(): Promise<void> {
    const purged = await sessionTokenRepository.purgeExpired();
    if (purged > 0) console.log(`[auth] purged ${purged} expired session(s)`);
  },

  /**
   * Creates the initial admin account from env vars if no admin exists yet.
   * Refuses weak credentials outright: a half-configured install should fail
   * loudly rather than come up with admin/admin.
   */
  async ensureBootstrapAdmin(): Promise<void> {
    if (await userRepository.adminExists()) return;
    const { username, password } = config.bootstrapAdmin;
    if (!username || !password) {
      console.warn(
        '[auth] no admin account exists yet and ADMIN_USERNAME/ADMIN_PASSWORD are not set — set them and restart the api service to bootstrap one',
      );
      return;
    }
    const policyError = passwordPolicyError(password);
    if (policyError) {
      console.error(
        `[auth] REFUSING to bootstrap admin "${username}": ${policyError}. Set a strong ADMIN_PASSWORD and restart the api service.`,
      );
      return;
    }
    await userRepository.create({
      username,
      passwordHash: hashPassword(password),
      role: 'admin',
      subjectId: null,
    });
    console.log(`[auth] bootstrapped admin account "${username}"`);
  },
};
