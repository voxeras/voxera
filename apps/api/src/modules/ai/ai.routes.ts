import { z } from 'zod';
import { AiService } from './ai.service';
import { BadRequestError } from '../../common/errors';
import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import {
  aiGenerateSchema,
  aiRewriteSchema,
  aiSummarizeSchema,
  aiHashtagsSchema,
  aiSentimentSchema,
} from '@voxera/validation';
import { AiController } from './ai.controller';

const router: Router = Router();
const controller = new AiController();

router.use(authenticate);
router.use(resolveTenantContext);

router.post(
  '/generate',
  requirePermission('ai:create'),
  validate(aiGenerateSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.generate(req, res, next)
);
router.post(
  '/rewrite',
  requirePermission('ai:create'),
  validate(aiRewriteSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.rewrite(req, res, next)
);
router.post(
  '/summarize',
  requirePermission('ai:create'),
  validate(aiSummarizeSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.summarize(req, res, next)
);
router.post(
  '/hashtags',
  requirePermission('ai:create'),
  validate(aiHashtagsSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.hashtags(req, res, next)
);
router.post(
  '/sentiment',
  requirePermission('ai:create'),
  validate(aiSentimentSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.sentiment(req, res, next)
);

// POST /api/v1/ai/images: generate images and save them to the media library.
router.post(
  '/images',
  requirePermission('ai:create'),
  requirePermission('media:upload'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = z
        .object({
          prompt: z.string().trim().min(3, 'Describe the image you want').max(2000),
          aspect: z.enum(['square', 'portrait', 'landscape']).default('square'),
          count: z.number().int().min(1).max(4).default(1),
          brandColors: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).max(6).optional(),
        })
        .parse(req.body);
      if (!req.tenantContext?.workspaceId) throw new BadRequestError('Select a workspace first');
      const result = await new AiService().generateImages(req.tenantContext, req.user!.id, body);
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
