import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { requirePlatformAdmin } from '../../common/middleware/rbac';
import { AdminController } from './admin.controller';
import { DlqController } from './dlq.controller';
import { FeatureFlagController } from '../feature-flags/feature-flag.controller';

const router: Router = Router();
const adminController = new AdminController();
const dlqController = new DlqController();
const featureFlagController = new FeatureFlagController();

// Strictly guard all admin endpoints with Platform Administrator authorization
router.use(authenticate);
router.use(requirePlatformAdmin);

// Platform System & Health
router.get('/health', (req: Request, res: Response, next: NextFunction) =>
  adminController.getHealth(req, res, next)
);
router.get('/metrics-summary', (req: Request, res: Response, next: NextFunction) =>
  adminController.getMetricsSummary(req, res, next)
);
router.get('/queues', (req: Request, res: Response, next: NextFunction) =>
  adminController.getQueues(req, res, next)
);
router.get('/queues/stuck', (req: Request, res: Response, next: NextFunction) =>
  adminController.getStuckJobs(req, res, next)
);
router.get('/system', (req: Request, res: Response, next: NextFunction) =>
  adminController.getSystem(req, res, next)
);

// Dead-Letter Queue (DLQ) Management
router.get('/dlq', (req: Request, res: Response, next: NextFunction) =>
  dlqController.list(req, res, next)
);
router.get('/dlq/:queueName/:jobId', (req: Request, res: Response, next: NextFunction) =>
  dlqController.getJob(req, res, next)
);
router.post('/dlq/:queueName/:jobId/retry', (req: Request, res: Response, next: NextFunction) =>
  dlqController.retry(req, res, next)
);
router.delete('/dlq/:queueName/:jobId', (req: Request, res: Response, next: NextFunction) =>
  dlqController.discard(req, res, next)
);
router.post('/dlq/bulk-retry', (req: Request, res: Response, next: NextFunction) =>
  dlqController.bulkRetry(req, res, next)
);

// Feature Flags Platform Administration
router.get('/feature-flags', (req: Request, res: Response, next: NextFunction) =>
  featureFlagController.list(req, res, next)
);
router.post('/feature-flags', (req: Request, res: Response, next: NextFunction) =>
  featureFlagController.create(req, res, next)
);
router.put('/feature-flags/:id', (req: Request, res: Response, next: NextFunction) =>
  featureFlagController.update(req, res, next)
);
router.delete('/feature-flags/:id', (req: Request, res: Response, next: NextFunction) =>
  featureFlagController.delete(req, res, next)
);

export default router;
