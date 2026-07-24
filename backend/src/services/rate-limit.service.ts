/**
 * Fixed-window, in-memory throttle for /auth/login. Two layers:
 *   - per IP+username: MAX_PER_KEY failures in a window locks that pair out
 *   - per IP:          MAX_PER_IP failures in a window locks the IP out
 *     (catches username spraying that never trips the per-username limit)
 *
 * In-memory is a deliberate fit for a single api instance at household scale;
 * counters resetting on restart is acceptable. See TODO.md before replicating
 * the api service.
 */

const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_KEY = 5;
const MAX_PER_IP = 30;

interface Bucket {
  count: number;
  windowStart: number;
}

export class LoginRateLimiter {
  private buckets = new Map<string, Bucket>();

  private bucketFor(key: string): Bucket {
    const now = Date.now();
    let bucket = this.buckets.get(key);
    if (!bucket || now - bucket.windowStart > WINDOW_MS) {
      bucket = { count: 0, windowStart: now };
      this.buckets.set(key, bucket);
    }
    return bucket;
  }

  /** Seconds until the caller may retry, or 0 if the attempt is allowed. */
  retryAfter(ip: string, username: string): number {
    const perKey = this.bucketFor(`${ip}|${username.toLowerCase()}`);
    const perIp = this.bucketFor(ip);
    if (perKey.count >= MAX_PER_KEY || perIp.count >= MAX_PER_IP) {
      const windowStart = perKey.count >= MAX_PER_KEY ? perKey.windowStart : perIp.windowStart;
      return Math.max(1, Math.ceil((windowStart + WINDOW_MS - Date.now()) / 1000));
    }
    return 0;
  }

  /** Returns true when this failure engages a lockout (for logging). */
  recordFailure(ip: string, username: string): boolean {
    const perKey = this.bucketFor(`${ip}|${username.toLowerCase()}`);
    const perIp = this.bucketFor(ip);
    perKey.count += 1;
    perIp.count += 1;
    return perKey.count === MAX_PER_KEY || perIp.count === MAX_PER_IP;
  }

  clearFailures(ip: string, username: string): void {
    this.buckets.delete(`${ip}|${username.toLowerCase()}`);
  }

  /** Drops fully aged-out windows so the map cannot grow unbounded. */
  prune(now = Date.now()): void {
    for (const [key, bucket] of this.buckets) {
      if (now - bucket.windowStart > WINDOW_MS) this.buckets.delete(key);
    }
  }

  reset(): void {
    this.buckets.clear();
  }
}

export const loginRateLimiter = new LoginRateLimiter();

setInterval(() => loginRateLimiter.prune(), WINDOW_MS).unref();
