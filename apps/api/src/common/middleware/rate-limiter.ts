import type { Request } from 'express';
import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import { config } from '../../config/index';
import { getRedisClient } from '../../config/redis';
import { RateLimitError } from '../errors/rate-limit-error';
import { tokenService } from '../../modules/auth/token.service';

/**
 * Returns the signed-in user id when the request carries a valid access token.
 * Only the JWT signature is checked (no DB lookup) so this stays cheap; full
 * authentication still happens in the route's `authenticate` middleware.
 */
export function rateLimitUserId(req: Request): string | null {
  const header = req.headers.authorization;
  const token =
    header && header.startsWith('Bearer ')
      ? header.slice(7)
      : typeof req.query?.token === 'string'
        ? req.query.token
        : null;
  if (!token) return null;
  try {
    return tokenService.verifyAccessToken(token).sub || null;
  } catch {
    return null;
  }
}

/**
 * Global limiter. Signed-in traffic is budgeted per user, so teams behind one office
 * IP (agencies, NAT) don't share a single bucket. Anonymous traffic is budgeted per IP.
 */
export function createRateLimiter() {
  let store: RedisStore | undefined;

  if (config.nodeEnv !== 'test') {
    try {
      const redisClient = getRedisClient();
      store = new RedisStore({
        sendCommand: (command: string, ...args: string[]) =>
          redisClient.call(command, ...args) as Promise<any>,
      });
    } catch {
      // Fallback to in-memory store if Redis client is not initialized
    }
  }

  return rateLimit({
    windowMs: config.rateLimiting.windowMs,
    max: (req: Request) => (rateLimitUserId(req) ? config.rateLimiting.maxAuthenticated : config.rateLimiting.max),
    keyGenerator: (req: Request) => {
      const userId = rateLimitUserId(req);
      return userId ? `user:${userId}` : `ip:${req.ip}`;
    },
    standardHeaders: true,
    legacyHeaders: false,
    ...(store ? { store } : {}),
    handler: (_req, _res, next) => {
      next(new RateLimitError());
    },
  });
}
