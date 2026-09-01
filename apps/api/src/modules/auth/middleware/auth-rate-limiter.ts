import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import { config } from '../../../config/index';
import { getRedisClient } from '../../../config/redis';
import { RateLimitError } from '../../../common/errors/rate-limit-error';

export function createAuthRateLimiter(options?: { max?: number; windowMs?: number }) {
  let store: RedisStore | undefined;

  if (config.nodeEnv !== 'test') {
    try {
      const redisClient = getRedisClient();
      store = new RedisStore({
        sendCommand: (command: string, ...args: string[]) =>
          redisClient.call(command, ...args) as Promise<any>,
        prefix: 'rl:auth:',
      });
    } catch {
      // Fallback in memory
    }
  }

  const windowMs = options?.windowMs || 60 * 1000; // 1 minute
  const max = options?.max || 10; // 10 attempts per minute

  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    ...(store ? { store } : {}),
    handler: (_req, _res, next) => {
      next(new RateLimitError('Too many authentication attempts. Please try again later.'));
    },
  });
}
