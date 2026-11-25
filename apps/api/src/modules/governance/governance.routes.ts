import { Router } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import { createLegalHoldSchema, createComplianceReportSchema } from '@voxera/validation';
import { governanceController } from './governance.controller';
import { requirePlanFeature } from '../billing/require-plan';

const router: Router = Router();

router.use(authenticate);
router.use(resolveTenantContext({ requireOrg: true }));
router.use(requirePlanFeature('governance'));

// Legal Holds
router.get('/legal-holds', requirePermission('legal_holds:read'), governanceController.listHolds);
router.post(
  '/legal-holds',
  requirePlanFeature('governance', { write: true }),
  requirePermission('legal_holds:create'),
  validate(createLegalHoldSchema, 'body'),
  governanceController.createHold
);
router.post(
  '/legal-holds/:holdId/release',
  requirePlanFeature('governance', { write: true }),
  requirePermission('legal_holds:release'),
  governanceController.releaseHold
);

// Compliance Reports
router.get('/compliance/reports', requirePermission('compliance:read'), governanceController.listReports);
router.post(
  '/compliance/reports',
  requirePlanFeature('governance', { write: true }),
  requirePermission('compliance:create'),
  validate(createComplianceReportSchema, 'body'),
  governanceController.requestReport
);
router.get('/compliance/reports/:reportId', requirePermission('compliance:read'), governanceController.getReport);

// Audit Integrity Verification
router.post('/audit/verify-integrity', requirePermission('governance:read'), governanceController.verifyAuditIntegrity);

export default router;
