import { enforceOrgRateLimit } from './org-rate-limit';
import { Request, Response, NextFunction } from 'express';
import { OrganizationModel } from '@voxera/db/models/organization.model';
import { OrganizationMembershipModel } from '@voxera/db/models/organization-membership.model';
import { WorkspaceModel } from '@voxera/db/models/workspace.model';
import { WorkspaceMembershipModel } from '@voxera/db/models/workspace-membership.model';
import { UnauthorizedError } from '../errors/unauthorized-error';
import { ForbiddenError } from '../errors/forbidden-error';
import { NotFoundError } from '../errors/not-found-error';
import { BadRequestError } from '../errors/bad-request-error';
import { DEFAULT_ORG_ROLES, DEFAULT_WORKSPACE_ROLES } from '@voxera/constants';
import type { TenantContext, OrgRole, WorkspaceRole } from '@voxera/types';

export interface TenantContextOptions {
  requireOrg?: boolean;
  requireWorkspace?: boolean;
}

/**
 * Tenant Context Middleware with explicit precedence and conflict resolution:
 * 1. Path parameters take precedence.
 * 2. If X-Organization-Id conflicts with an organization path parameter, reject with 400 Bad Request.
 * 3. If X-Workspace-Id conflicts with a workspace path parameter, reject with 400 Bad Request.
 * 4. If X-Organization-Id conflicts with the parent organization of a resolved workspace, reject with 400 Bad Request.
 * 5. Headers only establish tenant context for endpoints without explicit path parameters.
 * 6. Never silently select between conflicting tenant identifiers.
 */
function createTenantMiddleware(options: TenantContextOptions = { requireOrg: true }) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }

    const pathOrgId = req.params.organizationId;
    const headerOrgId = req.headers['x-organization-id'] as string | undefined;
    const pathWsId = req.params.workspaceId;
    const headerWsId = req.headers['x-workspace-id'] as string | undefined;

    // 1. Conflict Check: Path Organization vs Header Organization
    if (pathOrgId && headerOrgId && pathOrgId !== headerOrgId) {
      return next(
        new BadRequestError(
          'Conflicting organization identifiers between path parameter and X-Organization-Id header'
        )
      );
    }

    // 2. Conflict Check: Path Workspace vs Header Workspace
    if (pathWsId && headerWsId && pathWsId !== headerWsId) {
      return next(
        new BadRequestError(
          'Conflicting workspace identifiers between path parameter and X-Workspace-Id header'
        )
      );
    }

    let organizationId = pathOrgId || headerOrgId;
    const workspaceId = pathWsId || headerWsId;

    let resolvedWorkspace: any = null;

    // 3. Workspace lookup & Conflict Check with Organization
    if (workspaceId) {
      resolvedWorkspace = await WorkspaceModel.findOne({
        _id: workspaceId,
        deletedAt: null,
      });

      if (!resolvedWorkspace) {
        return next(
          new NotFoundError('Workspace not found or does not belong to this organization')
        );
      }

      // Check if header org conflicts with workspace parent org
      if (headerOrgId && resolvedWorkspace.organizationId !== headerOrgId) {
        return next(
          new BadRequestError(
            'Conflicting organization identifiers between workspace and X-Organization-Id header'
          )
        );
      }

      // Check if path org conflicts with workspace parent org
      if (pathOrgId && resolvedWorkspace.organizationId !== pathOrgId) {
        return next(
          new NotFoundError('Workspace not found or does not belong to this organization')
        );
      }

      if (!organizationId) {
        organizationId = resolvedWorkspace.organizationId;
      }
    }

    if (!organizationId) {
      if (options.requireOrg) {
        return next(new ForbiddenError('Organization context is required'));
      }
      return next();
    }

    // 4. Verify organization exists and is active
    const organization = await OrganizationModel.findOne({
      _id: organizationId,
      deletedAt: null,
    });

    if (!organization) {
      return next(new NotFoundError('Organization not found'));
    }

    // 5. Verify user has active membership in organization
    const orgMembership = await OrganizationMembershipModel.findOne({
      organizationId,
      userId: req.user.id,
      status: 'active',
    });

    if (!orgMembership) {
      return next(new ForbiddenError('You do not belong to this organization'));
    }

    const orgRole = orgMembership.orgRole as OrgRole;
    const permissions: string[] = [...(DEFAULT_ORG_ROLES[orgRole]?.permissions || [])];
    let resolvedWorkspaceId: string | null = null;
    let resolvedWorkspaceRole: WorkspaceRole | null = null;

    // 6. Resolve Workspace permissions
    if (workspaceId && resolvedWorkspace) {
      resolvedWorkspaceId = resolvedWorkspace._id.toString();

      // Check workspace membership
      const wsMembership = await WorkspaceMembershipModel.findOne({
        workspaceId: resolvedWorkspaceId,
        organizationId,
        userId: req.user.id,
      });

      if (wsMembership) {
        resolvedWorkspaceRole = wsMembership.workspaceRole as WorkspaceRole;
        const wsPerms = DEFAULT_WORKSPACE_ROLES[resolvedWorkspaceRole]?.permissions || [];
        permissions.push(...wsPerms);
      } else if (orgRole === 'owner' || orgRole === 'admin') {
        // Org owners and admins inherit manager role on workspaces
        resolvedWorkspaceRole = 'manager';
        permissions.push(...DEFAULT_WORKSPACE_ROLES.manager.permissions);
      } else if (options.requireWorkspace) {
        return next(new ForbiddenError('You do not have access to this workspace'));
      }
    } else if (options.requireWorkspace) {
      return next(new ForbiddenError('Workspace context is required'));
    }

    const tenantContext: TenantContext = {
      userId: req.user.id,
      email: req.user.email,
      organizationId,
      workspaceId: resolvedWorkspaceId,
      orgRole,
      workspaceRole: resolvedWorkspaceRole,
      permissions: Array.from(new Set(permissions)),
      requestId: String(req.id || ''),
    };

    req.tenantContext = tenantContext;
    // Tests exercise many routes per second for one organization; the limiter has its own tests.
    if (process.env.NODE_ENV === 'test' && process.env.ORG_RATE_LIMIT !== 'on') return next();
    return enforceOrgRateLimit(req, _res, next);
  };
}

export function resolveTenantContext(
  optionsOrReq?: TenantContextOptions | Request,
  resOrNext?: Response | NextFunction,
  maybeNext?: NextFunction
): any {
  // If invoked directly as Express middleware: (req, res, next)
  if (
    optionsOrReq &&
    (optionsOrReq as any).headers &&
    typeof maybeNext === 'function'
  ) {
    const req = optionsOrReq as Request;
    const res = resOrNext as Response;
    const next = maybeNext as NextFunction;
    return createTenantMiddleware({ requireOrg: true })(req, res, next);
  }

  const options = (optionsOrReq as TenantContextOptions) || { requireOrg: true };
  return createTenantMiddleware(options);
}
