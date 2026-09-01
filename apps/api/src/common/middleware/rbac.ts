import { Request, Response, NextFunction } from 'express';
import { ForbiddenError } from '../errors/forbidden-error';
import { UnauthorizedError } from '../errors/unauthorized-error';
import { hasPermission } from '@voxera/constants';
import type { OrgRole, WorkspaceRole } from '@voxera/types';

/**
 * Middleware requiring a specific fine-grained permission (e.g. 'workspaces:create', 'members:manage').
 */
export function requirePermission(permission: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.tenantContext) {
      return next(new UnauthorizedError('Tenant context is required'));
    }

    if (!hasPermission(req.tenantContext.permissions, permission)) {
      return next(
        new ForbiddenError(`Insufficient permissions. Required: ${permission}`)
      );
    }

    next();
  };
}

/**
 * Middleware requiring specific organization-level roles (e.g. ['owner', 'admin']).
 */
export function requireOrgRole(allowedRoles: OrgRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.tenantContext) {
      return next(new UnauthorizedError('Tenant context is required'));
    }

    if (!allowedRoles.includes(req.tenantContext.orgRole)) {
      return next(
        new ForbiddenError(
          `Action requires one of the following roles: ${allowedRoles.join(', ')}`
        )
      );
    }

    next();
  };
}

/**
 * Middleware requiring specific workspace-level roles.
 */
export function requireWorkspaceRole(allowedRoles: WorkspaceRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.tenantContext) {
      return next(new UnauthorizedError('Tenant context is required'));
    }

    // Org owners and admins inherit full workspace authority
    if (req.tenantContext.orgRole === 'owner' || req.tenantContext.orgRole === 'admin') {
      return next();
    }

    if (!req.tenantContext.workspaceRole || !allowedRoles.includes(req.tenantContext.workspaceRole)) {
      return next(
        new ForbiddenError(
          `Workspace action requires one of the following roles: ${allowedRoles.join(', ')}`
        )
      );
    }

    next();
  };
}

/**
 * Middleware requiring internal Platform Administrator privileges (platformRole === 'platform_admin').
 * Strictly isolates platform operational controls from standard organization owners and admins.
 */
export function requirePlatformAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    return next(new UnauthorizedError('Authentication is required for platform administration'));
  }

  if (req.user.platformRole !== 'platform_admin') {
    return next(new ForbiddenError('Access denied. Platform Administrator privileges required.'));
  }

  next();
}
