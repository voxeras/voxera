import { Router } from 'express';
import { organizationController } from './organization.controller';
import { invitationController } from './invitation.controller';
import { workspaceController } from '../workspaces/workspace.controller';
import { authenticate } from '../auth/middleware/authenticate';
import { requireVerifiedEmail } from '../../common/middleware/email-verified';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission, requireOrgRole } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import {
  createOrganizationSchema,
  updateOrganizationSchema,
  transferOwnershipSchema,
  updateOrgMemberSchema,
  createInvitationSchema,
  createWorkspaceSchema,
  addWorkspaceMemberSchema,
  updateWorkspaceMemberSchema,
} from '@voxera/validation';

const router: Router = Router();

// Organization Collection Endpoints
router.post(
  '/',
  authenticate,
  requireVerifiedEmail,
  validate(createOrganizationSchema, 'body'),
  (req, res, next) => organizationController.create(req, res, next)
);

router.get('/', authenticate, (req, res, next) =>
  organizationController.list(req, res, next)
);

// Individual Organization Endpoints
router.get(
  '/:organizationId',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  requirePermission('organizations:read'),
  (req, res, next) => organizationController.getById(req, res, next)
);

router.patch(
  '/:organizationId',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  requirePermission('organizations:update'),
  validate(updateOrganizationSchema, 'body'),
  (req, res, next) => organizationController.update(req, res, next)
);

router.post(
  '/:organizationId/transfer-ownership',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  requireOrgRole(['owner']),
  validate(transferOwnershipSchema, 'body'),
  (req, res, next) => organizationController.transferOwnership(req, res, next)
);

router.delete(
  '/:organizationId',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  requireOrgRole(['owner']),
  (req, res, next) => organizationController.delete(req, res, next)
);

router.post(
  '/:organizationId/leave',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  (req, res, next) => organizationController.leave(req, res, next)
);

// Organization Members Endpoints
router.get(
  '/:organizationId/members',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  requirePermission('members:read'),
  (req, res, next) => organizationController.listMembers(req, res, next)
);

router.patch(
  '/:organizationId/members/:memberId',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  requirePermission('members:manage'),
  validate(updateOrgMemberSchema, 'body'),
  (req, res, next) => organizationController.updateMember(req, res, next)
);

router.delete(
  '/:organizationId/members/:memberId',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  requirePermission('members:manage'),
  (req, res, next) => organizationController.removeMember(req, res, next)
);

// Organization Invitations Endpoints
router.get(
  '/:organizationId/invitations',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  requirePermission('members:read'),
  (req, res, next) => invitationController.list(req, res, next)
);

router.post(
  '/:organizationId/invitations',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  requirePermission('members:manage'),
  validate(createInvitationSchema, 'body'),
  (req, res, next) => invitationController.create(req, res, next)
);

router.post(
  '/:organizationId/invitations/:invitationId/resend',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  requirePermission('members:manage'),
  (req, res, next) => invitationController.resend(req, res, next)
);

router.delete(
  '/:organizationId/invitations/:invitationId',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  requirePermission('members:manage'),
  (req, res, next) => invitationController.revoke(req, res, next)
);

// Nested Workspaces on Organization
router.post(
  '/:organizationId/workspaces',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  requirePermission('workspaces:create'),
  validate(createWorkspaceSchema, 'body'),
  (req, res, next) => workspaceController.create(req, res, next)
);

router.get(
  '/:organizationId/workspaces',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  requirePermission('workspaces:read'),
  (req, res, next) => workspaceController.list(req, res, next)
);

// BUG-005 FIX: Nested workspace member routes under org hierarchy
// GET /api/v1/organizations/:orgId/workspaces/:workspaceId/members
router.get(
  '/:organizationId/workspaces/:workspaceId/members',
  authenticate,
  resolveTenantContext({ requireWorkspace: true }),
  requirePermission('workspaces:read'),
  (req, res, next) => workspaceController.listMembers(req, res, next)
);

// POST /api/v1/organizations/:orgId/workspaces/:workspaceId/members
router.post(
  '/:organizationId/workspaces/:workspaceId/members',
  authenticate,
  resolveTenantContext({ requireWorkspace: true }),
  requirePermission('workspaces:manage_members'),
  validate(addWorkspaceMemberSchema, 'body'),
  (req, res, next) => workspaceController.addMember(req, res, next)
);

// PATCH /api/v1/organizations/:orgId/workspaces/:workspaceId/members/:memberId
router.patch(
  '/:organizationId/workspaces/:workspaceId/members/:memberId',
  authenticate,
  resolveTenantContext({ requireWorkspace: true }),
  requirePermission('workspaces:manage_members'),
  validate(updateWorkspaceMemberSchema, 'body'),
  (req, res, next) => workspaceController.updateMemberRole(req, res, next)
);

// DELETE /api/v1/organizations/:orgId/workspaces/:workspaceId/members/:memberId
router.delete(
  '/:organizationId/workspaces/:workspaceId/members/:memberId',
  authenticate,
  resolveTenantContext({ requireWorkspace: true }),
  requirePermission('workspaces:manage_members'),
  (req, res, next) => workspaceController.removeMember(req, res, next)
);

export default router;
