import { Router } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import { enterpriseSsoConfigSchema, createEnterpriseDomainSchema } from '@voxera/validation';
import { enterpriseSsoController } from './enterprise-sso.controller';
import { requirePlanFeature } from '../billing/require-plan';

const router: Router = Router();

// Public SSO Login flow
router.get('/login/:organizationSlug', enterpriseSsoController.initiateLogin);
router.post('/callback', enterpriseSsoController.handleCallback);

// Authenticated Organization SSO Management
router.use(authenticate);
router.use(resolveTenantContext({ requireOrg: true }));
router.use(requirePlanFeature('enterprise'));

router.get('/configuration', requirePermission('enterprise:read'), enterpriseSsoController.getConfiguration);
router.post(
  '/configurations',
  requirePlanFeature('enterprise', { write: true }),
  requirePermission('enterprise:manage'),
  validate(enterpriseSsoConfigSchema, 'body'),
  enterpriseSsoController.configureSso
);
router.patch(
  '/configuration',
  requirePlanFeature('enterprise', { write: true }),
  requirePermission('enterprise:manage'),
  enterpriseSsoController.configureSso
);
router.delete(
  '/configuration',
  requirePlanFeature('enterprise', { write: true }),
  requirePermission('enterprise:manage'),
  enterpriseSsoController.deleteConfiguration
);

// Enterprise Domains
router.get('/domains', requirePermission('enterprise:read'), enterpriseSsoController.listDomains);
router.post(
  '/domains',
  requirePlanFeature('enterprise', { write: true }),
  requirePermission('enterprise:manage'),
  validate(createEnterpriseDomainSchema, 'body'),
  enterpriseSsoController.addDomain
);
router.post(
  '/domains/:domainId/verify',
  requirePlanFeature('enterprise', { write: true }),
  requirePermission('enterprise:manage'),
  enterpriseSsoController.verifyDomain
);
router.delete(
  '/domains/:domainId',
  requirePlanFeature('enterprise', { write: true }),
  requirePermission('enterprise:manage'),
  enterpriseSsoController.deleteDomain
);

export default router;
