import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { validate } from '../../common/middleware/validate';
import { globalSearchSchema } from '@voxera/validation';
import { SearchController } from './search.controller';

const router: Router = Router();
const controller = new SearchController();

router.use(authenticate);
router.use(resolveTenantContext);

router.get(
  '/',
  validate(globalSearchSchema, 'query'),
  (req: Request, res: Response, next: NextFunction) => controller.query(req, res, next)
);

export default router;
