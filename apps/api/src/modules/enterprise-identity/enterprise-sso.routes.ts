import { Router, type Request, type Response, type NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import { enterpriseSsoConfigSchema, createEnterpriseDomainSchema } from '@voxera/validation';
import { enterpriseSsoController } from './enterprise-sso.controller';
import { requirePlanFeature } from '../billing/require-plan';

const router: Router = Router();

/** Express 4 doesn't catch rejected promises: send them to the error handler instead of hanging. */
const safe =
  (handler: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };

// Public SSO Login flow
router.get('/login/:organizationSlug', safe(enterpriseSsoController.initiateLogin));
router.post('/callback', safe(enterpriseSsoController.handleCallback));
router.post('/mobile/start', safe(enterpriseSsoController.startMobile));
router.post('/mobile/exchange', safe(enterpriseSsoController.exchangeMobile));

// Authenticated Organization SSO Management
router.use(authenticate);
router.use(resolveTenantContext({ requireOrg: true }));
router.use(requirePlanFeature('enterprise'));

router.get('/configuration', requirePermission('enterprise:read'), safe(enterpriseSsoController.getConfiguration));
router.post(
  '/configurations',
  requirePlanFeature('enterprise', { write: true }),
  requirePermission('enterprise:manage'),
  validate(enterpriseSsoConfigSchema, 'body'),
  safe(enterpriseSsoController.configureSso)
);
router.patch(
  '/configuration',
  requirePlanFeature('enterprise', { write: true }),
  requirePermission('enterprise:manage'),
  safe(enterpriseSsoController.configureSso)
);
router.delete(
  '/configuration',
  requirePlanFeature('enterprise', { write: true }),
  requirePermission('enterprise:manage'),
  safe(enterpriseSsoController.deleteConfiguration)
);

// Enterprise Domains
router.get('/domains', requirePermission('enterprise:read'), safe(enterpriseSsoController.listDomains));
router.post(
  '/domains',
  requirePlanFeature('enterprise', { write: true }),
  requirePermission('enterprise:manage'),
  validate(createEnterpriseDomainSchema, 'body'),
  safe(enterpriseSsoController.addDomain)
);
router.post(
  '/domains/:domainId/verify',
  requirePlanFeature('enterprise', { write: true }),
  requirePermission('enterprise:manage'),
  safe(enterpriseSsoController.verifyDomain)
);
router.delete(
  '/domains/:domainId',
  requirePlanFeature('enterprise', { write: true }),
  requirePermission('enterprise:manage'),
  safe(enterpriseSsoController.deleteDomain)
);

export default router;
