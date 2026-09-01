import { Request, Response, NextFunction } from 'express';
import Redis from 'ioredis';
import { getRedisClient } from '../../config/redis';

export type RateLimitScope = 'ip' | 'user' | 'organization' | 'workspace' | 'api_key';

export interface DistributedRateLimiterOptions {
  scope?: RateLimitScope;
  windowSeconds?: number;     // Sliding window size in seconds (default: 60)
  maxRequests?: number;       // Max requests within window (default: 100)
  prefix?: string;            // Redis key prefix (default: 'rl')
  keyGenerator?: (req: Request) => string | undefined;
}

/**
 * Extracts rate-limiting key identifier based on configured scope.
 */
export function getRateLimitKey(req: Request, scope: RateLimitScope, customGen?: (req: Request) => string | undefined): string {
  if (customGen) {
    const custom = customGen(req);
    if (custom) return custom;
  }

  switch (scope) {
    case 'user':
      return req.user?.id || req.ip || 'anonymous';
    case 'organization':
      return req.tenantContext?.organizationId || req.user?.id || req.ip || 'anonymous';
    case 'workspace':
      return req.tenantContext?.workspaceId || req.tenantContext?.organizationId || req.ip || 'anonymous';
    case 'api_key':
      return (req.headers['x-api-key'] as string) || req.ip || 'anonymous';
    case 'ip':
    default:
      return req.ip || req.connection?.remoteAddress || '127.0.0.1';
  }
}

/**
 * Creates a distributed Redis-backed sliding window rate limiter middleware.
 */
export function distributedRateLimiter(options: DistributedRateLimiterOptions = {}) {
  const scope = options.scope || 'ip';
  const windowSeconds = options.windowSeconds || 60;
  const maxRequests = options.maxRequests || 100;
  const prefix = options.prefix || 'rl';

  // In-memory fallback if Redis is unavailable
  const inMemoryStore = new Map<string, { count: number; resetTime: number }>();

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const identifier = getRateLimitKey(req, scope, options.keyGenerator);
    const key = `${prefix}:${scope}:${identifier}`;
    const now = Date.now();
    const windowMs = windowSeconds * 1000;

    let currentCount = 0;
    const resetTimeMs = now + windowMs;
    let redis: Redis | null = null;

    try {
      redis = getRedisClient();
    } catch {
      redis = null;
    }

    if (redis && redis.status === 'ready') {
      try {
        const pipeline = redis.pipeline();
        const clearBefore = now - windowMs;

        // Sliding window using sorted sets: members are timestamps
        pipeline.zremrangebyscore(key, 0, clearBefore);
        pipeline.zadd(key, now, `${now}-${Math.random()}`);
        pipeline.zcard(key);
        pipeline.expire(key, windowSeconds);

        const results = await pipeline.exec();
        if (results && results[2] && results[2][1] !== undefined) {
          currentCount = Number(results[2][1]);
        }
      } catch {
        // Fallback to in-memory on Redis failure
        currentCount = recordInMemory(inMemoryStore, key, now, windowMs);
      }
    } else {
      currentCount = recordInMemory(inMemoryStore, key, now, windowMs);
    }

    const remaining = Math.max(0, maxRequests - currentCount);
    const retryAfterSeconds = Math.ceil(windowSeconds);

    // Set standard rate limit headers
    res.setHeader('RateLimit-Limit', maxRequests);
    res.setHeader('RateLimit-Remaining', remaining);
    res.setHeader('RateLimit-Reset', Math.ceil(resetTimeMs / 1000));

    if (currentCount > maxRequests) {
      res.setHeader('Retry-After', retryAfterSeconds);
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: `Too many requests for scope '${scope}'. Please retry after ${retryAfterSeconds} seconds.`,
          details: { scope, limit: maxRequests, retryAfterSeconds },
        },
      });
      return;
    }

    next();
  };
}

function recordInMemory(
  store: Map<string, { count: number; resetTime: number }>,
  key: string,
  now: number,
  windowMs: number
): number {
  const record = store.get(key);
  if (!record || now >= record.resetTime) {
    store.set(key, { count: 1, resetTime: now + windowMs });
    return 1;
  }
  record.count += 1;
  return record.count;
}
