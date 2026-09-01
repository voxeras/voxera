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

export default router;
