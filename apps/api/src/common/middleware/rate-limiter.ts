import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import { config } from '../../config/index';
import { getRedisClient } from '../../config/redis';
import { RateLimitError } from '../errors/rate-limit-error';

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
    max: config.rateLimiting.max,
    standardHeaders: true,
    legacyHeaders: false,
    ...(store ? { store } : {}),
    handler: (_req, _res, next) => {
      next(new RateLimitError());
    },
  });
}
