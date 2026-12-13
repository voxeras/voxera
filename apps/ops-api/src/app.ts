import path from 'path';
import fs from 'fs';
import express, { type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { consoleErrorHandler, createStaffAuthRouter, notFound, ok, requireStaff, type StaffAuthConfig } from '@voxera/staff-auth';
import { customerRoutes } from './modules/customers/customer.routes';
import { ticketRoutes } from './modules/tickets/ticket.routes';
import { leadRoutes } from './modules/leads/lead.routes';
import { configRoutes } from './modules/config/config.routes';
import { overviewRoutes } from './modules/overview/overview.routes';
import { logger } from './logger';
import { errorReporter } from './error-reporter';

/** Who may open the ops console. Superadmin is always allowed. Per-route roles narrow this further. */
export const OPS_ROLES = ['support', 'sales', 'finance'] as const;

export function createOpsApp(deps: { staffAuth: StaffAuthConfig; webOrigin: string; staticDir?: string }): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: deps.webOrigin, credentials: true }));
  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());

  app.get('/health', (_req, res) => ok(res, { status: 'ok', service: 'ops-api' }));

  app.use(
    '/api/auth',
    createStaffAuthRouter(deps.staffAuth, OPS_ROLES)
  );

  const api = express.Router();
  api.use(requireStaff(deps.staffAuth, OPS_ROLES));
  api.use('/overview', overviewRoutes());
  api.use('/customers', customerRoutes());
  api.use('/tickets', ticketRoutes());
  api.use('/leads', leadRoutes());
  api.use('/config', configRoutes());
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
