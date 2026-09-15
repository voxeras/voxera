import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import {
  listConversationsSchema,
  sendMessageSchema,
  updateConversationSchema,
  cannedReplySchema,
} from '@voxera/validation';
import { InboxController } from './inbox.controller';

const router: Router = Router();
const controller = new InboxController();

router.use(authenticate);
router.use(resolveTenantContext);

router.get(
  '/',
  requirePermission('inbox:read'),
  validate(listConversationsSchema, 'query'),
  (req: Request, res: Response, next: NextFunction) => controller.listConversations(req, res, next)
);
router.get(
  '/conversations',
  requirePermission('inbox:read'),
  validate(listConversationsSchema, 'query'),
  (req: Request, res: Response, next: NextFunction) => controller.listConversations(req, res, next)
);
router.get(
  '/conversations/:conversationId/messages',
  requirePermission('inbox:read'),
  (req: Request, res: Response, next: NextFunction) => controller.getMessages(req, res, next)
);
router.post(
  '/conversations/:conversationId/messages',
  requirePermission('inbox:create'),
  validate(sendMessageSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.sendMessage(req, res, next)
);
router.patch(
  '/conversations/:conversationId',
  requirePermission('inbox:update'),
  validate(updateConversationSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.updateConversation(req, res, next)
);

// Canned Replies (canonical route)
router.get(
  '/saved-replies',
  requirePermission('inbox:read'),
  (req: Request, res: Response, next: NextFunction) => controller.listCannedReplies(req, res, next)
);
router.post(
  '/saved-replies',
  requirePermission('inbox:create'),
  validate(cannedReplySchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.createCannedReply(req, res, next)
);

// BUG-007 FIX: /canned-replies alias (was returning 404, QA used this route)
router.get(
  '/canned-replies',
  requirePermission('inbox:read'),
  (req: Request, res: Response, next: NextFunction) => controller.listCannedReplies(req, res, next)
);
router.post(
  '/canned-replies',
  requirePermission('inbox:create'),
  validate(cannedReplySchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.createCannedReply(req, res, next)
);

export default router;
