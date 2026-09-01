import { Router, Request, Response, NextFunction } from 'express';
import { linkPreviewController } from './link-preview.controller';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { validate } from '../../common/middleware/validate';
import { queryLinkPreviewSchema, linkPreviewIdParamSchema } from '@voxera/validation';

const router: Router = Router();

// GET /api/v1/link-previews — Query link preview (SSRF safe)
router.get(
  '/',
  authenticate,
  resolveTenantContext,
  validate(queryLinkPreviewSchema, 'query'),
  (req: Request, res: Response, next: NextFunction) => linkPreviewController.getPreview(req, res, next)
);

// GET /api/v1/link-previews/:previewId — Get cached link preview by ID
router.get(
  '/:previewId',
  authenticate,
  resolveTenantContext,
  validate(linkPreviewIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => linkPreviewController.getById(req, res, next)
);

export const linkPreviewRoutes: Router = router;
