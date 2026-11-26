import { z } from 'zod';
import pino from 'pino';

const configSchema = z.object({
  nodeEnv: z.enum(['development', 'production', 'test']).default('development'),
  mongodbUri: z.string().min(1),
  redisUrl: z.string().min(1),
  logLevel: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  // Outbox dispatcher settings
  outboxPollIntervalMs: z.coerce.number().default(2000),
  outboxBatchSize: z.coerce.number().default(100),
  outboxMaxDispatchAttempts: z.coerce.number().default(5),
  // Encryption
  encryptionKeys: z.string().transform((val) => JSON.parse(val) as Record<string, string>),
  encryptionActiveKeyVersion: z.coerce.number(),
  apiUrl: z.string().default('http://localhost:4000'),
  internalWorkerSecret: z.string().optional(),
});

const parsed = configSchema.safeParse({
  nodeEnv: process.env.NODE_ENV,
  mongodbUri: process.env.MONGODB_URI,
  redisUrl: process.env.REDIS_URL,
  logLevel: process.env.LOG_LEVEL,
  outboxPollIntervalMs: process.env.OUTBOX_POLL_INTERVAL_MS,
  outboxBatchSize: process.env.OUTBOX_BATCH_SIZE,
  outboxMaxDispatchAttempts: process.env.OUTBOX_MAX_DISPATCH_ATTEMPTS,
  encryptionKeys: process.env.ENCRYPTION_KEYS,
  encryptionActiveKeyVersion: process.env.ENCRYPTION_ACTIVE_KEY_VERSION,
  apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL,
  internalWorkerSecret: process.env.INTERNAL_WORKER_SECRET,
});

if (!parsed.success) {
  console.error('Worker configuration error:', parsed.error.format());
  process.exit(1);
}

// No development fallbacks in production: refuse to start instead of running with known values.
if (parsed.data.nodeEnv === 'production' && !parsed.data.internalWorkerSecret) {
  console.error('Worker configuration error: INTERNAL_WORKER_SECRET is required in production');
  process.exit(1);
}

export const config = { ...parsed.data, internalWorkerSecret: parsed.data.internalWorkerSecret || 'dev-internal-worker-secret' };

export const logger = pino({
  level: config.logLevel,
  redact: {
    paths: [
      'password',
      '*.password',
      'accessToken',
      '*.accessToken',
      'refreshToken',
      '*.refreshToken',
      'apiKey',
      '*.apiKey',
      'mfaSecret',
      '*.mfaSecret',
      'encryptionKeys',
      '*.encryptionKeys',
    ],
    censor: '[REDACTED]',
  },
  transport:
    config.nodeEnv === 'development'
      ? { target: 'pino-pretty', options: { colorize: true } }
      : undefined,
});
