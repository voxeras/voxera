import { Request, Response } from 'express';
import { resolveTenantContext } from '../src/common/middleware/tenant-context';
import { OrganizationModel } from '../src/database/models/organization.model';
import { OrganizationMembershipModel } from '../src/database/models/organization-membership.model';
import { WorkspaceModel } from '../src/database/models/workspace.model';
import { WorkspaceMembershipModel } from '../src/database/models/workspace-membership.model';
import { ForbiddenError } from '../src/common/errors/forbidden-error';
import { NotFoundError } from '../src/common/errors/not-found-error';
import { BadRequestError } from '../src/common/errors/bad-request-error';

describe('Tenant Context Middleware & Conflict Policy (Phase 3.1 Suite)', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: jest.Mock;

  beforeEach(() => {
    mockReq = {
      params: {},
      headers: {},
      body: {},
      query: {},
      user: {
        id: 'user-tc-1',
        email: 'tc@voxera.io',
        firstName: 'TC',
        lastName: 'User',
        status: 'active',
        platformRole: 'user',
        emailVerified: true,
      },
    };
    mockRes = {};
    mockNext = jest.fn();
    jest.restoreAllMocks();
  });

  it('should reject when organization context is required but missing', async () => {
    const middleware = resolveTenantContext({ requireOrg: true });
    await middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalledWith(expect.any(ForbiddenError));
    expect(mockNext.mock.calls[0][0].message).toContain('Organization context is required');
  });

  it('should reject when organization is not found', async () => {
    mockReq.params = { organizationId: 'nonexistent-org' };
    jest.spyOn(OrganizationModel, 'findOne').mockResolvedValue(null);

    const middleware = resolveTenantContext({ requireOrg: true });
    await middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalledWith(expect.any(NotFoundError));
  });

  it('should reject when authenticated user is not an active member of organization (cross-tenant rejection)', async () => {
    mockReq.params = { organizationId: 'org-tc-1' };
    jest.spyOn(OrganizationModel, 'findOne').mockResolvedValue({ _id: 'org-tc-1' } as any);
    jest.spyOn(OrganizationMembershipModel, 'findOne').mockResolvedValue(null);

    const middleware = resolveTenantContext({ requireOrg: true });
    await middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalledWith(expect.any(ForbiddenError));
    expect(mockNext.mock.calls[0][0].message).toContain('You do not belong to this organization');
  });

  it('should allow path-only tenant context', async () => {
    mockReq.params = { organizationId: 'org-path-1' };
    jest.spyOn(OrganizationModel, 'findOne').mockResolvedValue({ _id: 'org-path-1' } as any);
    jest.spyOn(OrganizationMembershipModel, 'findOne').mockResolvedValue({
      organizationId: 'org-path-1',
      userId: 'user-tc-1',
      orgRole: 'member',
      status: 'active',
    } as any);

    const middleware = resolveTenantContext({ requireOrg: true });
    await middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalledWith();
    expect((mockReq as any).tenantContext.organizationId).toBe('org-path-1');
  });

  it('should allow header-only tenant context when path parameter is absent', async () => {
    mockReq.headers = { 'x-organization-id': 'org-header-1' };
    jest.spyOn(OrganizationModel, 'findOne').mockResolvedValue({ _id: 'org-header-1' } as any);
    jest.spyOn(OrganizationMembershipModel, 'findOne').mockResolvedValue({
      organizationId: 'org-header-1',
      userId: 'user-tc-1',
      orgRole: 'member',
      status: 'active',
    } as any);

    const middleware = resolveTenantContext({ requireOrg: true });
    await middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalledWith();
    expect((mockReq as any).tenantContext.organizationId).toBe('org-header-1');
  });

  it('should allow matching path and header organization identifiers', async () => {
    mockReq.params = { organizationId: 'org-match-1' };
    mockReq.headers = { 'x-organization-id': 'org-match-1' };
    jest.spyOn(OrganizationModel, 'findOne').mockResolvedValue({ _id: 'org-match-1' } as any);
    jest.spyOn(OrganizationMembershipModel, 'findOne').mockResolvedValue({
      organizationId: 'org-match-1',
      userId: 'user-tc-1',
      orgRole: 'member',
      status: 'active',
    } as any);

    const middleware = resolveTenantContext({ requireOrg: true });
    await middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalledWith();
    expect((mockReq as any).tenantContext.organizationId).toBe('org-match-1');
  });

  it('should reject with 400 Bad Request on conflicting organization IDs between path and header', async () => {
    mockReq.params = { organizationId: 'org-path-1' };
    mockReq.headers = { 'x-organization-id': 'org-header-different' };

    const middleware = resolveTenantContext({ requireOrg: true });
    await middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalledWith(expect.any(BadRequestError));
    expect(mockNext.mock.calls[0][0].message).toContain(
      'Conflicting organization identifiers between path parameter and X-Organization-Id header'
    );
  });

  it('should reject with 400 Bad Request on conflicting workspace IDs between path and header', async () => {
    mockReq.params = { workspaceId: 'ws-path-1' };
    mockReq.headers = { 'x-workspace-id': 'ws-header-different' };

    const middleware = resolveTenantContext({ requireOrg: true });
    await middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalledWith(expect.any(BadRequestError));
    expect(mockNext.mock.calls[0][0].message).toContain(
      'Conflicting workspace identifiers between path parameter and X-Workspace-Id header'
    );
  });

  it('should reject with 400 Bad Request when X-Organization-Id conflicts with resolved workspace parent organization', async () => {
    mockReq.params = { workspaceId: 'ws-1' };
    mockReq.headers = { 'x-organization-id': 'org-header-unrelated' };

    jest.spyOn(WorkspaceModel, 'findOne').mockResolvedValue({
      _id: 'ws-1',
      organizationId: 'org-parent-actual',
    } as any);

    const middleware = resolveTenantContext({ requireOrg: true });
    await middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalledWith(expect.any(BadRequestError));
    expect(mockNext.mock.calls[0][0].message).toContain(
      'Conflicting organization identifiers between workspace and X-Organization-Id header'
    );
  });

  it('should inherit manager permissions on workspaces for organization owners', async () => {
    mockReq.params = { organizationId: 'org-1', workspaceId: 'ws-1' };
    jest.spyOn(OrganizationModel, 'findOne').mockResolvedValue({ _id: 'org-1' } as any);
    jest.spyOn(OrganizationMembershipModel, 'findOne').mockResolvedValue({
      organizationId: 'org-1',
      userId: 'user-tc-1',
      orgRole: 'owner',
      status: 'active',
    } as any);
    jest.spyOn(WorkspaceModel, 'findOne').mockResolvedValue({
      _id: 'ws-1',
      organizationId: 'org-1',
    } as any);
    jest.spyOn(WorkspaceMembershipModel, 'findOne').mockResolvedValue(null);

    const middleware = resolveTenantContext({ requireOrg: true, requireWorkspace: true });
    await middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalledWith();
    expect((mockReq as any).tenantContext.workspaceRole).toBe('manager');
  });
});
