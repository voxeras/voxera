import { Router, Request, Response, NextFunction } from 'express';
import { mediaController } from './media.controller';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import {
  mediaIdParamSchema,
  uploadSessionIdParamSchema,
  createUploadSessionSchema,
  completeUploadSessionSchema,
  mediaQuerySchema,
  updateMediaAltTextSchema,
} from '@voxera/validation';

import { z } from 'zod';
import { BadRequestError } from '../../common/errors';
import { videoEditService } from './video-edit.service';

const router: Router = Router();

function mediaScope(req: Request) {
  const workspaceId = req.tenantContext?.workspaceId;
  if (!workspaceId) throw new BadRequestError('Select a workspace first');
  return { organizationId: req.tenantContext!.organizationId, workspaceId };
}

// GET /api/v1/media/video-edits/:jobId — progress of a trim
router.get('/video-edits/:jobId', authenticate, resolveTenantContext, requirePermission('media:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!/^[0-9a-f]{24}$/i.test(req.params.jobId || '')) throw new BadRequestError('Invalid id');
    res.json({ success: true, data: await videoEditService.status(mediaScope(req), req.params.jobId!) });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/media/:mediaId/trim — queue a trimmed copy of a video
router.post(
  '/:mediaId/trim',
  authenticate,
  resolveTenantContext,
  requirePermission('media:upload'),
  validate(mediaIdParamSchema, 'params'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = z.object({ startMs: z.number().int().min(0), endMs: z.number().int().min(1) }).parse(req.body || {});
      res.status(202).json({ success: true, data: await videoEditService.requestTrim(mediaScope(req), req.user!.id, req.params.mediaId!, body) });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/v1/media/upload-sessions — Request presigned upload session
router.post(
  '/upload-sessions',
  authenticate,
  resolveTenantContext,
  requirePermission('media:upload'),
  validate(createUploadSessionSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) =>
    mediaController.createUploadSession(req, res, next)
);

// POST /api/v1/media/upload-session — Request presigned upload session (alias)
router.post(
  '/upload-session',
  authenticate,
  resolveTenantContext,
  requirePermission('media:upload'),
  validate(createUploadSessionSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) =>
    mediaController.createUploadSession(req, res, next)
);

// POST /api/v1/media/confirm-upload — Confirm upload (alias)
router.post(
  '/confirm-upload',
  authenticate,
  resolveTenantContext,
  requirePermission('media:upload'),
  (req: Request, res: Response, next: NextFunction) => {
    req.params.sessionId = req.body.sessionId;
    mediaController.completeUploadSession(req, res, next);
  }
);

// GET /api/v1/media/upload-sessions/:sessionId — Get upload session
router.get(
  '/upload-sessions/:sessionId',
  authenticate,
  resolveTenantContext,
  requirePermission('media:upload'),
  validate(uploadSessionIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) =>
    mediaController.getUploadSession(req, res, next)
);

// POST /api/v1/media/upload-sessions/:sessionId/complete — Complete upload and register asset
router.post(
  '/upload-sessions/:sessionId/complete',
  authenticate,
  resolveTenantContext,
  requirePermission('media:upload'),
  validate(uploadSessionIdParamSchema, 'params'),
  validate(completeUploadSessionSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) =>
    mediaController.completeUploadSession(req, res, next)
);

// GET /api/v1/media — List media assets
router.get(
  '/',
  authenticate,
  resolveTenantContext,
  requirePermission('media:read'),
  validate(mediaQuerySchema, 'query'),
  (req: Request, res: Response, next: NextFunction) => mediaController.list(req, res, next)
);

// GET /api/v1/media/:mediaId — Get single media asset with download URL
router.get(
  '/:mediaId',
  authenticate,
  resolveTenantContext,
  requirePermission('media:read'),
  validate(mediaIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => mediaController.getById(req, res, next)
);

// GET /api/v1/media/:mediaId/content: the image bytes, so the editor can load it into a canvas.
router.get(
  '/:mediaId/content',
  authenticate,
  resolveTenantContext,
  requirePermission('media:read'),
  validate(mediaIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => mediaController.content(req, res, next)
);

router.post(
  '/studio',
  authenticate,
  resolveTenantContext,
  requirePermission('media:upload'),
  (req: Request, res: Response, next: NextFunction) => mediaController.studioSave(req, res, next)
);

router.patch(
  '/:mediaId',
  authenticate,
  resolveTenantContext,
  requirePermission('media:update'),
  validate(mediaIdParamSchema, 'params'),
  validate(updateMediaAltTextSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => mediaController.updateAltText(req, res, next)
);

// DELETE /api/v1/media/:mediaId — Soft delete media asset
router.delete(
  '/:mediaId',
  authenticate,
  resolveTenantContext,
  requirePermission('media:delete'),
  validate(mediaIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => mediaController.delete(req, res, next)
);

export const mediaRoutes: Router = router;
