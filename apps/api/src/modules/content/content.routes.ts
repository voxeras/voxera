import { Router, Request, Response, NextFunction } from 'express';
import { contentController } from './content.controller';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import {
  contentIdParamSchema,
  contentVersionParamSchema,
  createContentItemSchema,
  updateContentItemSchema,
  contentQuerySchema,
  contentNoteSchema,
  restoreVersionSchema,
} from '@voxera/validation';

const router: Router = Router();

// POST /api/v1/content — Create new content item
router.post(
  '/',
  authenticate,
  resolveTenantContext,
  requirePermission('content:create'),
  validate(createContentItemSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => contentController.create(req, res, next)
);

// GET /api/v1/content — List content items
router.get(
  '/',
  authenticate,
  resolveTenantContext,
  requirePermission('content:read'),
  validate(contentQuerySchema, 'query'),
  (req: Request, res: Response, next: NextFunction) => contentController.list(req, res, next)
);

// GET /api/v1/content/:contentId — Get content item by ID
router.get(
  '/:contentId',
  authenticate,
  resolveTenantContext,
  requirePermission('content:read'),
  validate(contentIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => contentController.getById(req, res, next)
);

router.post(
  '/:contentId/notes',
  authenticate,
  resolveTenantContext,
  requirePermission('content:update'),
  validate(contentIdParamSchema, 'params'),
  validate(contentNoteSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => contentController.addNote(req, res, next)
);

// PATCH /api/v1/content/:contentId — Update content item
router.patch(
  '/:contentId',
  authenticate,
  resolveTenantContext,
  requirePermission('content:update'),
  validate(contentIdParamSchema, 'params'),
  validate(updateContentItemSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => contentController.update(req, res, next)
);

// PUT /api/v1/content/:contentId — Alias for PATCH (BUG-004 FIX: was returning 404 instead of updating)
router.put(
  '/:contentId',
  authenticate,
  resolveTenantContext,
  requirePermission('content:update'),
  validate(contentIdParamSchema, 'params'),
  validate(updateContentItemSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => contentController.update(req, res, next)
);

// DELETE /api/v1/content/:contentId — Soft delete content item
router.delete(
  '/:contentId',
  authenticate,
  resolveTenantContext,
  requirePermission('content:delete'),
  validate(contentIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => contentController.delete(req, res, next)
);

// GET /api/v1/content/:contentId/versions — List version snapshots
router.get(
  '/:contentId/versions',
  authenticate,
  resolveTenantContext,
  requirePermission('content:read'),
  validate(contentIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => contentController.getVersions(req, res, next)
);

// GET /api/v1/content/:contentId/versions/:version — Get specific version snapshot
router.get(
  '/:contentId/versions/:version',
  authenticate,
  resolveTenantContext,
  requirePermission('content:read'),
  validate(contentVersionParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => contentController.getVersion(req, res, next)
);

// POST /api/v1/content/:contentId/restore/:version — Restore past version snapshot
router.post(
  '/:contentId/restore/:version',
  authenticate,
  resolveTenantContext,
  requirePermission('content:restore'),
  validate(contentVersionParamSchema, 'params'),
  validate(restoreVersionSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => contentController.restoreVersion(req, res, next)
);

router.post(
  '/:contentId/versions/:version/restore',
  authenticate,
  resolveTenantContext,
  requirePermission('content:restore'),
  validate(contentVersionParamSchema, 'params'),
  validate(restoreVersionSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => contentController.restoreVersion(req, res, next)
);

// POST /api/v1/content/:contentId/submit-for-review — Submit content item for review
router.post(
  '/:contentId/submit-for-review',
  authenticate,
  resolveTenantContext,
  requirePermission('content:submit'),
  validate(contentIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => contentController.submitForReview(req, res, next)
);

// POST /api/v1/content/:contentId/archive — Archive content item
router.post(
  '/:contentId/archive',
  authenticate,
  resolveTenantContext,
  requirePermission('content:archive'),
  validate(contentIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => contentController.archive(req, res, next)
);

export const contentRoutes: Router = router;
