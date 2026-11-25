import { Router, Request, Response, NextFunction } from 'express';
import { publicationController } from './publication.controller';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import {
  contentIdParamSchema,
  publicationIdParamSchema,
  createPublicationSchema,
  createPublicationFromBodySchema,
  updatePublicationSchema,
  publicationQuerySchema,
  bulkValidateSchema,
  duplicatePublicationSchema,
  schedulePublicationSchema,
  reschedulePublicationSchema,
  cancelPublicationSchema,
  retryPublicationSchema,
  publicationCalendarQuerySchema,
} from '@voxera/validation';

const contentPubRouter: Router = Router({ mergeParams: true });
const pubRouter: Router = Router();

// ============================================================================
// CONTENT-SCOPED PUBLICATION ROUTES: /api/v1/content/:contentId/publications
// ============================================================================

// POST /api/v1/content/:contentId/publications — Create publication variant
contentPubRouter.post(
  '/',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:create'),
  validate(contentIdParamSchema, 'params'),
  validate(createPublicationSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => publicationController.create(req, res, next)
);

// GET /api/v1/content/:contentId/publications — List publications for content item
contentPubRouter.get(
  '/',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:read'),
  validate(contentIdParamSchema, 'params'),
  validate(publicationQuerySchema, 'query'),
  (req: Request, res: Response, next: NextFunction) => publicationController.list(req, res, next)
);

// ============================================================================
// WORKSPACE-SCOPED ROOT ROUTES: /api/v1/publications
// ============================================================================

// GET /api/v1/publications/calendar — Workspace publication calendar
pubRouter.get(
  '/calendar',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:read'),
  validate(publicationCalendarQuerySchema, 'query'),
  (req: Request, res: Response, next: NextFunction) =>
    publicationController.getCalendar(req, res, next)
);

pubRouter.post(
  '/emergency-pause',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:schedule'),
  (req: Request, res: Response, next: NextFunction) =>
    publicationController.emergencyPause(req, res, next)
);

pubRouter.post(
  '/resume-all',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:schedule'),
  (req: Request, res: Response, next: NextFunction) =>
    publicationController.resumeAll(req, res, next)
);

// POST /api/v1/publications/bulk-validate — Bulk capability validation
pubRouter.post(
  '/bulk-validate',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:validate'),
  validate(bulkValidateSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) =>
    publicationController.bulkValidate(req, res, next)
);

// POST /api/v1/publications — Create publication (contentId supplied in body)
// BUG-001/002 FIX: Clients can POST { contentItemId, socialProviderAccountId, body } directly
pubRouter.post(
  '/',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:create'),
  validate(createPublicationFromBodySchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => {
    req.params.contentId = req.body.contentItemId || req.body.contentId;
    publicationController.create(req, res, next);
  }
);

// GET /api/v1/publications — Workspace publication listing
pubRouter.get(
  '/',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:read'),
  validate(publicationQuerySchema, 'query'),
  (req: Request, res: Response, next: NextFunction) => publicationController.list(req, res, next)
);

// GET /api/v1/publications/:publicationId — Get publication by ID
pubRouter.get(
  '/:publicationId',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:read'),
  validate(publicationIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => publicationController.getById(req, res, next)
);

// PATCH /api/v1/publications/:publicationId — Update publication
pubRouter.patch(
  '/:publicationId',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:update'),
  validate(publicationIdParamSchema, 'params'),
  validate(updatePublicationSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => publicationController.update(req, res, next)
);

// DELETE /api/v1/publications/:publicationId — Soft delete publication
pubRouter.delete(
  '/:publicationId',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:delete'),
  validate(publicationIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => publicationController.delete(req, res, next)
);

// POST /api/v1/publications/:publicationId/validate — Run capability validation
pubRouter.post(
  '/:publicationId/validate',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:validate'),
  validate(publicationIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) =>
    publicationController.validate(req, res, next)
);

// GET /api/v1/publications/:publicationId/preview — Structured preview
pubRouter.get(
  '/:publicationId/preview',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:read'),
  validate(publicationIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => publicationController.preview(req, res, next)
);

// POST /api/v1/publications/:publicationId/duplicate — Duplicate publication
pubRouter.post(
  '/:publicationId/duplicate',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:create'),
  validate(publicationIdParamSchema, 'params'),
  validate(duplicatePublicationSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) =>
    publicationController.duplicate(req, res, next)
);

// ============================================================================
// PHASE 6 PUBLISHING EXECUTION & SCHEDULING ENDPOINTS
// ============================================================================

// POST /api/v1/publications/content/:contentId — Alias for creating publication
pubRouter.post(
  '/content/:contentId',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:create'),
  validate(contentIdParamSchema, 'params'),
  validate(createPublicationSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => publicationController.create(req, res, next)
);

// POST /api/v1/publications/:publicationId/publish — Publish immediately
pubRouter.post(
  '/:publicationId/publish',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:publish'),
  validate(publicationIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) =>
    publicationController.publishImmediately(req, res, next)
);

// POST /api/v1/publications/:publicationId/schedule — Schedule publication
pubRouter.post(
  '/:publicationId/schedule',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:schedule'),
  validate(publicationIdParamSchema, 'params'),
  validate(schedulePublicationSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) =>
    publicationController.schedule(req, res, next)
);

// PATCH /api/v1/publications/:publicationId/schedule — Reschedule publication
pubRouter.patch(
  '/:publicationId/schedule',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:schedule'),
  validate(publicationIdParamSchema, 'params'),
  validate(reschedulePublicationSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) =>
    publicationController.reschedule(req, res, next)
);

// POST /api/v1/publications/:publicationId/reschedule — Reschedule publication alias
pubRouter.post(
  '/:publicationId/reschedule',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:schedule'),
  validate(publicationIdParamSchema, 'params'),
  validate(reschedulePublicationSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) =>
    publicationController.reschedule(req, res, next)
);

// POST /api/v1/publications/:publicationId/cancel — Cancel publication
pubRouter.post(
  '/:publicationId/cancel',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:cancel'),
  validate(publicationIdParamSchema, 'params'),
  validate(cancelPublicationSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => publicationController.cancel(req, res, next)
);

// GET /api/v1/publications/:publicationId/attempts — List publish attempts
pubRouter.get(
  '/:publicationId/attempts',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:read_attempts'),
  validate(publicationIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) =>
    publicationController.getAttempts(req, res, next)
);

// GET /api/v1/publications/:publicationId/insights — Live post insights
pubRouter.get(
  '/:publicationId/insights',
  authenticate,
  resolveTenantContext,
  requirePermission('analytics:read'),
  validate(publicationIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) =>
    publicationController.getInsights(req, res, next)
);

// POST /api/v1/publications/:publicationId/retry — Manual retry
pubRouter.post(
  '/:publicationId/retry',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:retry'),
  validate(publicationIdParamSchema, 'params'),
  validate(retryPublicationSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => publicationController.retry(req, res, next)
);

export const contentPublicationRoutes: Router = contentPubRouter;
export const publicationRoutes: Router = pubRouter;
