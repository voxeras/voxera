import type { Request, Response, NextFunction } from 'express';
import { Router } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import {
  createDashboardSchema,
  updateDashboardSchema,
  createCustomMetricSchema,
  createCompetitorProfileSchema,
} from '@voxera/validation';
import { extendedAnalyticsController } from './extended-analytics.controller';
import { requirePlanFeature } from '../billing/require-plan';
import { ga4Service } from './ga4.service';

const router: Router = Router();

// This router shares the /api/v1/analytics mount with the core analytics routes and is
// registered first, so its middleware must be scoped to its own paths. A bare
// router.use() here gated *every* analytics request (overview, audience, …) behind the
// Business-plan `dashboards` feature.
export const EXTENDED_ANALYTICS_PATHS = ['/dashboards', '/custom-metrics', '/anomalies', '/benchmarks', '/competitors', '/ga4'];
router.use(EXTENDED_ANALYTICS_PATHS, authenticate);
router.use(EXTENDED_ANALYTICS_PATHS, resolveTenantContext({ requireOrg: true }));
router.use(EXTENDED_ANALYTICS_PATHS, requirePlanFeature('dashboards'));

// Dashboards
router.get('/dashboards', requirePermission('analytics:read'), extendedAnalyticsController.listDashboards);
router.post(
  '/dashboards',
  requirePlanFeature('dashboards', { write: true }),
  requirePermission('analytics:dashboards:manage'),
  validate(createDashboardSchema, 'body'),
  extendedAnalyticsController.createDashboard
);
router.get('/dashboards/:dashboardId', requirePermission('analytics:read'), extendedAnalyticsController.getDashboard);
router.patch(
  '/dashboards/:dashboardId',
  requirePlanFeature('dashboards', { write: true }),
  requirePermission('analytics:dashboards:manage'),
  validate(updateDashboardSchema, 'body'),
  extendedAnalyticsController.updateDashboard
);
router.delete(
  '/dashboards/:dashboardId',
  requirePlanFeature('dashboards', { write: true }),
  requirePermission('analytics:dashboards:manage'),
  extendedAnalyticsController.deleteDashboard
);

// Custom Metrics
router.get('/custom-metrics', requirePermission('analytics:read'), extendedAnalyticsController.listCustomMetrics);
router.post(
  '/custom-metrics',
  requirePlanFeature('dashboards', { write: true }),
  requirePermission('analytics:custom_metrics:manage'),
  validate(createCustomMetricSchema, 'body'),
  extendedAnalyticsController.createCustomMetric
);
router.delete(
  '/custom-metrics/:metricId',
  requirePlanFeature('dashboards', { write: true }),
  requirePermission('analytics:custom_metrics:manage'),
  extendedAnalyticsController.deleteCustomMetric
);

// Anomalies
router.get('/anomalies', requirePermission('analytics:read'), extendedAnalyticsController.listAnomalies);
router.patch(
  '/anomalies/:anomalyId',
  requirePlanFeature('dashboards', { write: true }),
  requirePermission('analytics:anomalies:manage'),
  extendedAnalyticsController.updateAnomalyStatus
);

// Benchmarks & Competitors
router.get('/benchmarks', requirePermission('analytics:read'), extendedAnalyticsController.getBenchmarks);
router.get('/competitors', requirePermission('analytics:read'), extendedAnalyticsController.listCompetitors);
router.post(
  '/competitors',
  requirePlanFeature('dashboards', { write: true }),
  requirePermission('analytics:read'),
  validate(createCompetitorProfileSchema, 'body'),
  extendedAnalyticsController.addCompetitor
);
router.delete(
  '/competitors/:competitorId',
  requirePlanFeature('dashboards', { write: true }),
  requirePermission('analytics:read'),
  extendedAnalyticsController.deleteCompetitor
);

// Google Analytics 4: website traffic and conversions from social (service-account access).
const tenant = (req: Request) => ({
  organizationId: req.tenantContext!.organizationId,
  workspaceId: req.tenantContext!.workspaceId || '',
});
router.get('/ga4', requirePermission('analytics:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { organizationId, workspaceId } = tenant(req);
    res.json({ success: true, data: await ga4Service.status(organizationId, workspaceId) });
  } catch (err) {
    next(err);
  }
});
router.put('/ga4', requirePermission('analytics:dashboards:manage'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { organizationId, workspaceId } = tenant(req);
    const data = await ga4Service.connect(organizationId, workspaceId, req.user!.id, {
      propertyId: String(req.body?.propertyId || ''),
      serviceAccountJson: String(req.body?.serviceAccountJson || ''),
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});
router.delete('/ga4', requirePermission('analytics:dashboards:manage'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { organizationId, workspaceId } = tenant(req);
    res.json({ success: true, data: await ga4Service.disconnect(organizationId, workspaceId) });
  } catch (err) {
    next(err);
  }
});
router.get('/ga4/traffic', requirePermission('analytics:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { organizationId, workspaceId } = tenant(req);
    res.json({ success: true, data: await ga4Service.traffic(organizationId, workspaceId, String(req.query.range || '30d')) });
  } catch (err) {
    next(err);
  }
});

export default router;
