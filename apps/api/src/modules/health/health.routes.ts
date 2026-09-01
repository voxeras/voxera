import { Router } from 'express';
import { HealthController } from './health.controller';

const router: Router = Router();
const controller = new HealthController();

router.get('/', controller.check);
router.get('/live', controller.live);
router.get('/ready', controller.ready);

export default router;
