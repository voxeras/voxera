import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { PrivacyController } from './privacy.controller';

const router: Router = Router();
const controller = new PrivacyController();

router.use(authenticate);
router.use(resolveTenantContext);

router.post('/export', (req: Request, res: Response, next: NextFunction) =>
  controller.requestExport(req, res, next)
);

router.get('/exports/:exportId', (req: Request, res: Response, next: NextFunction) =>
  controller.getExport(req, res, next)
);

router.get('/delete-request', (req: Request, res: Response, next: NextFunction) =>
  controller.getPendingDeletion(req, res, next)
);

router.post('/delete-request', (req: Request, res: Response, next: NextFunction) =>
  controller.requestDeletion(req, res, next)
);

router.post('/delete-request/:requestId/cancel', (req: Request, res: Response, next: NextFunction) =>
  controller.cancelDeletion(req, res, next)
);

export default router;
