import pino from 'pino';
import { config } from '../../config/index';

const redactionPaths = [
  'req.headers.authorization',
  'req.headers.cookie',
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
  'jwtSecret',
  '*.jwtSecret',
];

export const logger = pino({
  level: config.logLevel,
  redact: {
    paths: redactionPaths,
    censor: '[REDACTED]',
  },
  ...(config.nodeEnv === 'development'
    ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        },
      }
    : {}),
});
