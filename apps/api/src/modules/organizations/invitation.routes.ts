import { Router } from 'express';
import { invitationController } from './invitation.controller';
import { authenticate } from '../auth/middleware/authenticate';
import { requireVerifiedEmail } from '../../common/middleware/email-verified';
import { validate } from '../../common/middleware/validate';
import { invitationTokenParamSchema } from '@voxera/validation';

const router: Router = Router();

// Preview invitation (Public / Authenticated)
router.get(
  '/:token',
  validate(invitationTokenParamSchema, 'params'),
  (req, res, next) => invitationController.preview(req, res, next)
);

// Accept invitation (Authenticated + Verified Email)
router.post(
  '/:token/accept',
  authenticate,
  requireVerifiedEmail,
  validate(invitationTokenParamSchema, 'params'),
  (req, res, next) => invitationController.accept(req, res, next)
);

export default router;
