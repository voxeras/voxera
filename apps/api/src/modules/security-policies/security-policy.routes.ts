import { Router } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import {
  organizationSecurityPolicySchema,
  updateDataResidencyPolicySchema,
} from '@voxera/validation';
import { securityPolicyController } from './security-policy.controller';

const router: Router = Router();

router.use(authenticate);
router.use(resolveTenantContext({ requireOrg: true }));

router.get('/', requirePermission('security_policies:read'), securityPolicyController.getPolicy);
router.patch(
  '/',
  requirePermission('security_policies:manage'),
  validate(organizationSecurityPolicySchema, 'body'),
  securityPolicyController.updatePolicy
);

// Data Residency endpoints
router.get(
  '/data-residency',
  requirePermission('data_residency:read'),
  securityPolicyController.getDataResidency
);
router.put(
  '/data-residency',
  requirePermission('data_residency:manage'),
  validate(updateDataResidencyPolicySchema, 'body'),
  securityPolicyController.updateDataResidency
);

export default router;
