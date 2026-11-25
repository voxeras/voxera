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

const router: Router = Router();

router.use(authenticate);
router.use(resolveTenantContext({ requireOrg: true }));
router.use(requirePlanFeature('dashboards'));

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

export default router;
