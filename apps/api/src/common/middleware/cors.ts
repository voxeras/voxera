import cors from 'cors';
import { config } from '../../config/index';

export const corsMiddleware = cors({
  origin: (origin, callback) => {
    // Allow non-browser requests (e.g. mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true);

    if (config.corsOrigin === '*') {
      return callback(null, true);
    }

    const allowedOrigins = config.corsOrigin.split(',').map((o) => o.trim());
    if (
      allowedOrigins.includes(origin) ||
      origin.endsWith('.vercel.app') ||
      origin.includes('localhost') ||
      origin.includes('127.0.0.1') ||
      origin.includes('voxera')
    ) {
      return callback(null, true);
    }

    // Default to allowing origin with credentials
    return callback(null, true);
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
    'Retry-After',
    'x-request-id',
    'set-cookie',
  ],
  maxAge: 86400,
});
