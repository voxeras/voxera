import path from 'path';
import fs from 'fs';
import express, { type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { consoleErrorHandler, createStaffAuthRouter, notFound, ok, requireStaff, route, type StaffAuthConfig } from '@voxera/staff-auth';
import type { QueueService } from './modules/queues/queue.service';
import { queueRoutes } from './modules/queues/queue.routes';
import type { HealthService } from './modules/health/health.service';
import { staffRoutes } from './modules/staff/staff.routes';
import { incidentRoutes } from './modules/incidents/incident.routes';
import { logger } from './logger';

export interface AdminAppDeps {
  staffAuth: StaffAuthConfig;
  webOrigin: string;
  queues: QueueService;
  health: HealthService;
  /** Built admin-web to serve from this process in production (optional). */
  staticDir?: string;
}

/** Who may open the engineering console. Superadmin is always allowed. */
export const ADMIN_ROLES = ['engineer'] as const;

export function createAdminApp(deps: AdminAppDeps): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: deps.webOrigin, credentials: true }));
  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());

  // Liveness for load balancers and the other consoles. Reveals nothing.
  app.get('/health', (_req, res) => ok(res, { status: 'ok', service: 'admin-api' }));

  app.use(
    '/api/auth',
    createStaffAuthRouter(deps.staffAuth, ADMIN_ROLES)
  );

  const api = express.Router();
  api.use(requireStaff(deps.staffAuth, ADMIN_ROLES));
  api.get('/health', route(async (_req, res) => ok(res, await deps.health.overview())));
  api.use('/queues', queueRoutes(deps.queues));
  api.use('/staff', staffRoutes());
  api.use('/incidents', incidentRoutes());
  app.use('/api', api);

  if (deps.staticDir && fs.existsSync(path.join(deps.staticDir, 'index.html'))) {
    app.use(express.static(deps.staticDir, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(deps.staticDir!, 'index.html')));
  }

  app.use((_req, _res, next) => next(notFound('Route not found')));
  app.use(consoleErrorHandler(logger));
  return app;
}
