import { Router } from 'express';
import { authenticateScim } from './scim-auth.middleware';
import { scimController } from './scim.controller';

const router: Router = Router();

router.use(authenticateScim);

router.get('/', scimController.listUsers);
router.post('/', scimController.createUser);
router.get('/:id', scimController.getUser);
router.patch('/:id', scimController.patchUser);
router.put('/:id', scimController.putUser);
router.delete('/:id', scimController.deleteUser);

export default router;
