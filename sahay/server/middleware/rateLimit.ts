import type { Request, Response, NextFunction } from 'express';

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix?: string;
}

interface BucketEntry {
  timestamps: number[];
}

export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, BucketEntry>();
  const { windowMs, maxRequests, keyPrefix = 'rl' } = options;

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    const now = Date.now();
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${clientIp}`;

    const entry = buckets.get(key) || { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((ts) => now - ts < windowMs);

    if (entry.timestamps.length >= maxRequests) {
      const oldest = entry.timestamps[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please wait briefly before submitting again.',
          retryAfterSeconds,
        },
      });
      return;
    }

    entry.timestamps.push(now);
    buckets.set(key, entry);

    // Periodic pruning for memory safety
    if (buckets.size > 2000) {
      for (const [bKey, bEntry] of buckets.entries()) {
        if (bEntry.timestamps.every((ts) => now - ts >= windowMs)) {
          buckets.delete(bKey);
        }
      }
    }

    next();
  };
}
