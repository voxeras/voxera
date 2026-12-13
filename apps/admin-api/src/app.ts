import path from 'path';
import fs from 'fs';
import express, { type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { consoleErrorHandler, createStaffAuthRouter, notFound, ok, requireRole, requireStaff, route, type StaffAuthConfig } from '@voxera/staff-auth';
import type { QueueService } from './modules/queues/queue.service';
import { queueRoutes } from './modules/queues/queue.routes';
import type { HealthService } from './modules/health/health.service';
import { staffRoutes } from './modules/staff/staff.routes';
import { incidentRoutes } from './modules/incidents/incident.routes';
import { vendorRoutes, type PublishVendorChange } from './modules/vendors/vendor.routes';
import { sloRoutes } from './modules/slo/slo.routes';
import { SloService } from './modules/slo/slo.service';
import { logger } from './logger';
import { errorReporter } from './error-reporter';

export interface AdminAppDeps {
  staffAuth: StaffAuthConfig;
  webOrigin: string;
  queues: QueueService;
  health: HealthService;
  /** SLO report; defaults to one built on `queues`. */
  slo?: SloService;
  /** Built admin-web to serve from this process in production (optional). */
  staticDir?: string;
  /** Tells the customer API that vendor settings changed. */
  publishVendorChange?: PublishVendorChange;
}

/**
 * Who may open the admin console. Superadmin is always allowed. Engineers see everything;
 * finance only sees Vendors (budgets, contracts and bills). Sales and support use the ops console.
 */
export const ADMIN_ROLES = ['engineer', 'finance'] as const;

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
  api.get('/health', requireRole('engineer'), route(async (_req, res) => ok(res, await deps.health.overview())));
  api.use('/queues', requireRole('engineer'), queueRoutes(deps.queues));
  api.use('/staff', requireRole('engineer'), staffRoutes());
  api.use('/incidents', requireRole('engineer'), incidentRoutes());
  api.use('/slo', requireRole('engineer'), sloRoutes(deps.slo || new SloService(deps.queues)));
  api.use('/vendors', vendorRoutes(deps.publishVendorChange));
  app.use('/api', api);

  if (deps.staticDir && fs.existsSync(path.join(deps.staticDir, 'index.html'))) {
    app.use(express.static(deps.staticDir, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(deps.staticDir!, 'index.html')));
  }

  app.use((_req, _res, next) => next(notFound('Route not found')));
  app.use(
    consoleErrorHandler(logger, (err, req) => {
      void errorReporter.capture(err, { request: { method: req.method, url: req.path }, user: req.staff ? { id: req.staff.id } : undefined });
    })
  );
  return app;
}
