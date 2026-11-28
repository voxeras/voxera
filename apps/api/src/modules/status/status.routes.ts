import { Router, type Request, type Response, type NextFunction } from 'express';
import { getPublicStatus } from './status.service';

/** Public, unauthenticated: powers the /status page. Contains no customer data. */
const router: Router = Router();

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.setHeader('Cache-Control', 'public, max-age=30');
    res.json({ success: true, data: await getPublicStatus() });
  } catch (err) {
    next(err);
  }
});

export const statusRoutes = router;
