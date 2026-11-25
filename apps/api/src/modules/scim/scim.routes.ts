import { Router } from 'express';
import { authenticateScim } from './scim-auth.middleware';
import { scimController } from './scim.controller';
import { requirePlanFeature } from '../billing/require-plan';

const router: Router = Router();

router.use(authenticateScim);
router.use(requirePlanFeature('enterprise'));

router.get('/', scimController.listUsers);
router.post('/', requirePlanFeature('enterprise', { write: true }), scimController.createUser);
router.get('/:id', scimController.getUser);
router.patch('/:id', requirePlanFeature('enterprise', { write: true }), scimController.patchUser);
router.put('/:id', requirePlanFeature('enterprise', { write: true }), scimController.putUser);
router.delete('/:id', requirePlanFeature('enterprise', { write: true }), scimController.deleteUser);

export default router;
