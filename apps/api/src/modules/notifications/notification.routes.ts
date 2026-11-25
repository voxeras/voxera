import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { validate } from '../../common/middleware/validate';
import { updateNotificationPreferencesSchema } from '@voxera/validation';
import { NotificationController } from './notification.controller';

const router: Router = Router();
const controller = new NotificationController();

router.use(authenticate);
router.use(resolveTenantContext({ requireOrg: false }));

// Real-time SSE Stream (authenticated & tenant-isolated)
router.get('/stream', (req: Request, res: Response, next: NextFunction) =>
  controller.stream(req, res, next)
);

router.post(
  '/devices',
  (req: Request, res: Response, next: NextFunction) => controller.registerDevice(req, res, next)
);
router.get(
  '/',
  (req: Request, res: Response, next: NextFunction) => controller.list(req, res, next)
);
router.get(
  '/unread-count',
  (req: Request, res: Response, next: NextFunction) => controller.getUnreadCount(req, res, next)
);
router.patch(
  '/:notificationId/read',
  (req: Request, res: Response, next: NextFunction) => controller.markAsRead(req, res, next)
);
router.post(
  '/read-all',
  (req: Request, res: Response, next: NextFunction) => controller.markAllAsRead(req, res, next)
);
router.get(
  '/preferences',
  (req: Request, res: Response, next: NextFunction) => controller.getPreferences(req, res, next)
);
router.patch(
  '/preferences',
  validate(updateNotificationPreferencesSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.updatePreferences(req, res, next)
);

export default router;
