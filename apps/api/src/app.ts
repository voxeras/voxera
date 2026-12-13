import express, { Application } from 'express';
import cookieParser from 'cookie-parser';
import { securityHeaders } from './common/middleware/security-headers';
import { corsMiddleware } from './common/middleware/cors';
import { requestIdMiddleware } from './common/middleware/request-id';
import { requestLogger } from './common/middleware/request-logger';
import { createRateLimiter } from './common/middleware/rate-limiter';
import { notFoundHandler } from './common/middleware/not-found';
import { errorHandler } from './common/middleware/error-handler';
import { latencyRecorder } from './common/middleware/latency-recorder';
import routes from './routes/index';

export function createApp(): Application {
  const app = express();

  // 0. Trust proxy (for Render / Cloudflare SSL termination)
  app.set('trust proxy', 1);

  // 1. Security headers
  app.use(securityHeaders);

  // 2. CORS
  app.use(corsMiddleware);

  // 3. Request ID
  app.use(requestIdMiddleware);

  // 4. Request logger, and request durations for the latency SLO
  app.use(requestLogger);
  app.use(latencyRecorder.middleware());

  // 5. Cookie parser
  app.use(cookieParser());

  // 6. Body parser (json with rawBody captured for webhook signature verification)
  app.use(
    express.json({
      limit: '10mb',
      verify: (req: any, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  // 7. Body parser (urlencoded)
  app.use(
    express.urlencoded({
      extended: true,
      limit: '10mb',
      verify: (req: any, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  // 8. Rate limiter (Applied after Redis is connected in server.ts or lazily inside)
  app.use(createRateLimiter());

  // 9. API routes
  app.use(routes);

  // 10. Not found handler
  app.use(notFoundHandler);

  // 11. Global error handler
  app.use(errorHandler);

  return app;
}
