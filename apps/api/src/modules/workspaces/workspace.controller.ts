import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { workspaceService, WorkspaceService } from './workspace.service';
import { workspaceMemberService, WorkspaceMemberService } from './workspace-member.service';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';

export class WorkspaceController extends BaseController {
  constructor(
    private readonly workspaces: WorkspaceService = workspaceService,
    private readonly members: WorkspaceMemberService = workspaceMemberService
  ) {
    super();
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.tenantContext) throw new UnauthorizedError('Authentication required');
      const { organizationId } = req.tenantContext;
      const workspace = await this.workspaces.createWorkspace(
        organizationId,
        req.user.id,
        req.body
      );
      this.created(res, workspace);
    } catch (error) {
      next(error);
    }
  }

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.tenantContext) throw new UnauthorizedError('Authentication required');
      const { organizationId, orgRole } = req.tenantContext;
      const list = await this.workspaces.getOrganizationWorkspaces(
        organizationId,
        req.user.id,
        orgRole
      );
      this.ok(res, list);
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { workspaceId } = req.params;
      const workspace = await this.workspaces.getWorkspaceById(organizationId, workspaceId);
      this.ok(res, workspace);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { workspaceId } = req.params;
      const workspace = await this.workspaces.updateWorkspace(
        organizationId,
        workspaceId,
        req.body
      );
      this.ok(res, workspace);
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { workspaceId } = req.params;
      await this.workspaces.deleteWorkspace(organizationId, workspaceId);
      this.ok(res, { message: 'Workspace deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async listMembers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { workspaceId } = req.params;
      const memberList = await this.members.listWorkspaceMembers(organizationId, workspaceId);
      this.ok(res, memberList);
    } catch (error) {
      next(error);
    }
  }

  async addMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.tenantContext) throw new UnauthorizedError('Authentication required');
      const { organizationId } = req.tenantContext;
      const { workspaceId } = req.params;
      const membership = await this.members.addWorkspaceMember(
        organizationId,
        workspaceId,
        req.body,
        req.user.id
      );
      this.created(res, membership);
    } catch (error) {
      next(error);
    }
  }

  async updateMemberRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { workspaceId, memberId } = req.params;
      const updated = await this.members.updateWorkspaceMemberRole(
        organizationId,
        workspaceId,
        memberId,
        req.body
      );
      this.ok(res, updated);
    } catch (error) {
      next(error);
    }
  }

  async removeMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.tenantContext) throw new UnauthorizedError('Authentication required');
      const { organizationId } = req.tenantContext;
      const { workspaceId, memberId } = req.params;
      await this.members.removeWorkspaceMember(
        organizationId,
        workspaceId,
        memberId,
        req.user.id
      );
      this.ok(res, { message: 'Member removed from workspace' });
    } catch (error) {
      next(error);
    }
  }
}

export const workspaceController = new WorkspaceController();
