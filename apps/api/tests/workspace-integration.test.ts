import http from 'http';
import { createApp } from '../src/app';
import { UserModel } from '../src/database/models/user.model';
import { OrganizationModel } from '../src/database/models/organization.model';
import { OrganizationMembershipModel } from '../src/database/models/organization-membership.model';
import { WorkspaceModel } from '../src/database/models/workspace.model';
import { WorkspaceMembershipModel } from '../src/database/models/workspace-membership.model';
import { OutboxEventModel } from '../src/database/models/outbox-event.model';
import { tokenService } from '../src/modules/auth/token.service';

describe('Workspaces & Workspace Memberships (Phase 3 Suite)', () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll((done) => {
    process.env.NODE_ENV = 'test';
    const app = createApp();
    server = app.listen(0, () => {
      const address = server.address();
      if (address && typeof address === 'object') {
        baseUrl = `http://127.0.0.1:${address.port}`;
      }
      done();
    });
  });

  afterAll((done) => {
    if (server) {
      server.close(done);
    } else {
      done();
    }
  });

  beforeEach(() => {
    jest.restoreAllMocks();
  });

  describe('POST /api/v1/organizations/:organizationId/workspaces', () => {
    it('should create a workspace scoped to the organization', async () => {
      const user: any = {
        _id: 'u-admin-1',
        email: 'admin@org.com',
        status: 'active',
        platformRole: 'user',
        emailVerified: true,
      };
      jest.spyOn(UserModel, 'findById').mockResolvedValue(user);

      jest.spyOn(OrganizationModel, 'findOne').mockResolvedValue({
        _id: 'org-ws-1',
        name: 'WS Org',
      } as any);

      jest.spyOn(OrganizationMembershipModel, 'findOne').mockResolvedValue({
        organizationId: 'org-ws-1',
        userId: 'u-admin-1',
        orgRole: 'admin',
        status: 'active',
      } as any);

      jest.spyOn(WorkspaceModel, 'findOne').mockResolvedValue(null);
      const mockWs: any = {
        _id: 'ws-marketing-1',
        organizationId: 'org-ws-1',
        name: 'Marketing',
        slug: 'marketing',
        createdBy: 'u-admin-1',
      };
      jest.spyOn(WorkspaceModel, 'create').mockResolvedValue(mockWs as any);
      const wsMemSpy = jest.spyOn(WorkspaceMembershipModel, 'create').mockResolvedValue({} as any);
      jest.spyOn(OrganizationModel, 'updateOne').mockResolvedValue({} as any);
      jest.spyOn(OutboxEventModel, 'create').mockResolvedValue({} as any);

      const token = tokenService.generateAccessToken({
        userId: user._id,
        email: user.email,
        sessionId: 'sess-1',
      });

      const res = await fetch(`${baseUrl}/api/v1/organizations/org-ws-1/workspaces`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: 'Marketing' }),
      });

      expect(res.status).toBe(201);
      const json = await res.json();
      expect(json.data.name).toBe('Marketing');
      expect(wsMemSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: 'org-ws-1',
          userId: 'u-admin-1',
          workspaceRole: 'manager',
        })
      );
    });
  });

  describe('Workspace Membership Prerequisite Enforcement', () => {
    it('POST /api/v1/workspaces/:workspaceId/members rejects adding non-org members', async () => {
      const adminUser: any = {
        _id: 'u-admin-1',
        email: 'admin@org.com',
        status: 'active',
        emailVerified: true,
      };
      jest.spyOn(UserModel, 'findById').mockResolvedValue(adminUser);

      jest.spyOn(WorkspaceModel, 'findOne').mockResolvedValue({
        _id: 'ws-1',
        organizationId: 'org-ws-1',
      } as any);

      jest.spyOn(OrganizationModel, 'findOne').mockResolvedValue({
        _id: 'org-ws-1',
      } as any);

      jest.spyOn(WorkspaceMembershipModel, 'findOne').mockResolvedValue(null);

      // Caller membership vs target user membership check
      jest.spyOn(OrganizationMembershipModel, 'findOne').mockImplementation((query: any) => {
        if (query?.userId === 'u-admin-1') {
          return Promise.resolve({
            organizationId: 'org-ws-1',
            userId: 'u-admin-1',
            orgRole: 'admin',
            status: 'active',
          } as any);
        }
        // Target user is NOT a member of the organization
        return Promise.resolve(null);
      });

      const token = tokenService.generateAccessToken({
        userId: adminUser._id,
        email: adminUser.email,
        sessionId: 'sess-1',
      });

      const res = await fetch(`${baseUrl}/api/v1/workspaces/ws-1/members`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          userId: '507f1f77bcf86cd799439011',
          workspaceRole: 'editor',
        }),
      });

      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.error.message).toContain('User must be an active member of the organization');
    });
  });
});
