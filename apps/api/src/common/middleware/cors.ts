import cors from 'cors';
import { config } from '../../config/index';

function allowedOrigins(): string[] {
  const origins = new Set<string>();
  for (const raw of config.corsOrigin.split(',')) {
    const origin = raw.trim();
    if (origin && origin !== '*') origins.add(origin.replace(/\/+$/, ''));
  }
  if (config.appUrl) origins.add(config.appUrl.replace(/\/+$/, ''));
  if (config.nodeEnv !== 'production') {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
  }
  return Array.from(origins);
}

export const corsMiddleware = cors({
  origin: (origin, callback) => {
    // Non-browser clients (curl, workers, mobile) send no Origin
    if (!origin) return callback(null, true);

    const allowed = allowedOrigins();
    if (allowed.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error(`CORS origin not allowed: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Request-Id',
    'x-request-id',
    'X-Requested-With',
    'x-requested-with',
    'X-Organization-Id',
    'x-organization-id',
    'X-Workspace-Id',
    'x-workspace-id',
    'X-API-Key',
    'x-api-key',
    'X-Refresh-Token-Transport',
    'x-refresh-token-transport',
    'Accept',
    'accept',
    'Origin',
    'origin',
    'Cookie',
    'cookie',
    'traceparent',
    'tracestate',
    'stripe-signature',
    'razorpay-signature',
  ],
  exposedHeaders: [
    'RateLimit-Limit',
    'RateLimit-Remaining',
    'RateLimit-Reset',
    'X-Org-RateLimit-Limit',
    'X-Org-RateLimit-Remaining',
    'Retry-After',
    'x-request-id',
    'set-cookie',
  ],
  maxAge: 86400,
});
