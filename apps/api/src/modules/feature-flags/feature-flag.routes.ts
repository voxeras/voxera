import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { FeatureFlagController } from './feature-flag.controller';

const router: Router = Router();
const controller = new FeatureFlagController();

// Optional auth: returns global flags if unauthenticated, or tenant/user-scoped flags if authenticated
router.get('/', (req: Request, res: Response, next: NextFunction) => {
  if (req.headers.authorization) {
    authenticate(req, res, (err?: unknown) => {
      if (err) return next(err);
      resolveTenantContext({ requireOrg: false })(req, res, () => controller.getFlags(req, res, next));
    });
  } else {
    controller.getFlags(req, res, next);
  }
});

export default router;
