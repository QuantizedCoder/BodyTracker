import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { LoginRateLimiter } from '../src/services/rate-limit.service.js';

describe('LoginRateLimiter', () => {
  let limiter: LoginRateLimiter;

  beforeEach(() => {
    vi.useFakeTimers();
    limiter = new LoginRateLimiter();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows attempts below the per-key threshold', () => {
    for (let i = 0; i < 4; i++) limiter.recordFailure('1.2.3.4', 'alice');
    expect(limiter.retryAfter('1.2.3.4', 'alice')).toBe(0);
  });

  it('locks out an IP+username pair after 5 failures', () => {
    for (let i = 0; i < 5; i++) limiter.recordFailure('1.2.3.4', 'alice');
    expect(limiter.retryAfter('1.2.3.4', 'alice')).toBeGreaterThan(0);
    // a different username from the same IP is still allowed
    expect(limiter.retryAfter('1.2.3.4', 'bob')).toBe(0);
    // the same username from a different IP is still allowed
    expect(limiter.retryAfter('5.6.7.8', 'alice')).toBe(0);
  });

  it('usernames are matched case-insensitively', () => {
    for (let i = 0; i < 5; i++) limiter.recordFailure('1.2.3.4', 'Alice');
    expect(limiter.retryAfter('1.2.3.4', 'alice')).toBeGreaterThan(0);
  });

  it('locks out an IP after 30 failures across usernames (spraying)', () => {
    for (let i = 0; i < 30; i++) limiter.recordFailure('1.2.3.4', `user-${i}`);
    expect(limiter.retryAfter('1.2.3.4', 'fresh-username')).toBeGreaterThan(0);
  });

  it('clears the pair counter on successful login', () => {
    for (let i = 0; i < 4; i++) limiter.recordFailure('1.2.3.4', 'alice');
    limiter.clearFailures('1.2.3.4', 'alice');
    for (let i = 0; i < 4; i++) limiter.recordFailure('1.2.3.4', 'alice');
    expect(limiter.retryAfter('1.2.3.4', 'alice')).toBe(0);
  });

  it('lockout expires after the 15-minute window', () => {
    for (let i = 0; i < 5; i++) limiter.recordFailure('1.2.3.4', 'alice');
    expect(limiter.retryAfter('1.2.3.4', 'alice')).toBeGreaterThan(0);
    vi.advanceTimersByTime(15 * 60 * 1000 + 1000);
    expect(limiter.retryAfter('1.2.3.4', 'alice')).toBe(0);
  });

  it('prune drops aged-out windows', () => {
    limiter.recordFailure('1.2.3.4', 'alice');
    vi.advanceTimersByTime(16 * 60 * 1000);
    limiter.prune();
    expect(limiter.retryAfter('1.2.3.4', 'alice')).toBe(0);
  });
});
