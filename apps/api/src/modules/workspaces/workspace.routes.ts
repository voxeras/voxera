import { Router } from 'express';
import { workspaceController } from './workspace.controller';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import {
  createWorkspaceSchema,
  updateWorkspaceSchema,
  addWorkspaceMemberSchema,
  updateWorkspaceMemberSchema,
} from '@voxera/validation';

const router: Router = Router();

// Workspace Collection Endpoints
router.get(
  '/',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  requirePermission('workspaces:read'),
  (req, res, next) => workspaceController.list(req, res, next)
);

router.post(
  '/',
  authenticate,
  resolveTenantContext({ requireOrg: true }),
  requirePermission('workspaces:create'),
  validate(createWorkspaceSchema, 'body'),
  (req, res, next) => workspaceController.create(req, res, next)
);

// Workspace Core Operations
router.get(
  '/:workspaceId',
  authenticate,
  resolveTenantContext({ requireWorkspace: true }),
  requirePermission('workspaces:read'),
  (req, res, next) => workspaceController.getById(req, res, next)
);

router.patch(
  '/:workspaceId',
  authenticate,
  resolveTenantContext({ requireWorkspace: true }),
  requirePermission('workspaces:update'),
  validate(updateWorkspaceSchema, 'body'),
  (req, res, next) => workspaceController.update(req, res, next)
);

router.delete(
  '/:workspaceId',
  authenticate,
  resolveTenantContext({ requireWorkspace: true }),
  requirePermission('workspaces:delete'),
  (req, res, next) => workspaceController.delete(req, res, next)
);

// Workspace Member Management
router.get(
  '/:workspaceId/members',
  authenticate,
  resolveTenantContext({ requireWorkspace: true }),
  requirePermission('workspaces:read'),
  (req, res, next) => workspaceController.listMembers(req, res, next)
);

router.post(
  '/:workspaceId/members',
  authenticate,
  resolveTenantContext({ requireWorkspace: true }),
  requirePermission('workspaces:manage_members'),
  validate(addWorkspaceMemberSchema, 'body'),
  (req, res, next) => workspaceController.addMember(req, res, next)
);

router.patch(
  '/:workspaceId/members/:memberId',
  authenticate,
  resolveTenantContext({ requireWorkspace: true }),
  requirePermission('workspaces:manage_members'),
  validate(updateWorkspaceMemberSchema, 'body'),
  (req, res, next) => workspaceController.updateMemberRole(req, res, next)
);

router.delete(
  '/:workspaceId/members/:memberId',
  authenticate,
  resolveTenantContext({ requireWorkspace: true }),
  requirePermission('workspaces:manage_members'),
  (req, res, next) => workspaceController.removeMember(req, res, next)
);

export default router;
