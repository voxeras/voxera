import pino from 'pino';

export const logger = pino({
  name: 'ops-api',
  level: process.env.LOG_LEVEL || 'info',
  redact: ['req.headers.authorization', 'req.headers.cookie', '*.password', '*.totpCode', '*.accessToken'],
});
