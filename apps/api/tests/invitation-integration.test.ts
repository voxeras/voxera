import http from 'http';
import { createApp } from '../src/app';
import { UserModel } from '../src/database/models/user.model';
import { OrganizationModel } from '../src/database/models/organization.model';
import { OrganizationMembershipModel } from '../src/database/models/organization-membership.model';
import { OrganizationInvitationModel } from '../src/database/models/organization-invitation.model';
import { WorkspaceMembershipModel } from '../src/database/models/workspace-membership.model';
import { OutboxEventModel } from '../src/database/models/outbox-event.model';
import { tokenService } from '../src/modules/auth/token.service';

describe('Organization Invitations (Phase 3 Suite)', () => {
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

  describe('POST /api/v1/organizations/:organizationId/invitations', () => {
    it('should create a hashed invitation token and emit member_invited event', async () => {
      const adminUser: any = {
        _id: 'u-admin-1',
        email: 'admin@org.com',
        status: 'active',
        platformRole: 'user',
        emailVerified: true,
      };
      jest.spyOn(UserModel, 'findById').mockResolvedValue(adminUser);

      jest.spyOn(OrganizationModel, 'findOne').mockResolvedValue({
        _id: 'org-inv-1',
        name: 'Invite Org',
      } as any);
      jest.spyOn(OrganizationModel, 'findById').mockResolvedValue({
        _id: 'org-inv-1',
        name: 'Invite Org',
      } as any);

      jest.spyOn(OrganizationMembershipModel, 'findOne').mockResolvedValue({
        organizationId: 'org-inv-1',
        userId: 'u-admin-1',
        orgRole: 'admin',
        status: 'active',
      } as any);

      jest.spyOn(UserModel, 'findOne').mockResolvedValue(null); // Target not an existing user yet
      jest.spyOn(OrganizationInvitationModel, 'updateMany').mockResolvedValue({} as any);

      const mockInvite: any = {
        _id: 'inv-1',
        organizationId: 'org-inv-1',
        email: 'colleague@company.com',
        orgRole: 'member',
        status: 'pending',
      };
      jest.spyOn(OrganizationInvitationModel, 'create').mockResolvedValue(mockInvite as any);
      const outboxSpy = jest.spyOn(OutboxEventModel, 'create').mockResolvedValue({} as any);

      const token = tokenService.generateAccessToken({
        userId: adminUser._id,
        email: adminUser.email,
        sessionId: 'sess-1',
      });

      const res = await fetch(`${baseUrl}/api/v1/organizations/org-inv-1/invitations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: 'colleague@company.com',
          orgRole: 'member',
        }),
      });

      expect(res.status).toBe(201);
      const json = await res.json();
      expect(json.data.invitation.email).toBe('colleague@company.com');
      expect(outboxSpy).toHaveBeenCalled();
    });
  });

  describe('POST /api/v1/invitations/:token/accept', () => {
    it('should reject acceptance if user email does not match invitation email', async () => {
      const wrongUser: any = {
        _id: 'u-wrong-1',
        email: 'wrong.person@other.com',
        status: 'active',
        platformRole: 'user',
        emailVerified: true,
      };
      jest.spyOn(UserModel, 'findById').mockResolvedValue(wrongUser);

      const rawToken = 'raw-invitation-token-123';
      const tokenHash = tokenService.hashToken(rawToken);

      jest.spyOn(OrganizationInvitationModel, 'findOne').mockResolvedValue({
        _id: 'inv-2',
        tokenHash,
        email: 'intended.person@company.com',
        organizationId: 'org-1',
        orgRole: 'member',
        status: 'pending',
        expiresAt: new Date(Date.now() + 1000000),
      } as any);

      const token = tokenService.generateAccessToken({
        userId: wrongUser._id,
        email: wrongUser.email,
        sessionId: 'sess-1',
      });

      const res = await fetch(`${baseUrl}/api/v1/invitations/${rawToken}/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.error.message).toContain('This invitation was sent to');
    });

    it('should accept invitation atomically and assign org + workspace memberships', async () => {
      const correctUser: any = {
        _id: 'u-correct-1',
        email: 'intended.person@company.com',
        status: 'active',
        platformRole: 'user',
        emailVerified: true,
      };
      jest.spyOn(UserModel, 'findById').mockResolvedValue(correctUser);

      const rawToken = 'raw-valid-invitation-token-456';
      const tokenHash = tokenService.hashToken(rawToken);

      const mockInvite: any = {
        _id: 'inv-3',
        tokenHash,
        email: 'intended.person@company.com',
        organizationId: 'org-1',
        orgRole: 'member',
        workspaceAssignments: [{ workspaceId: 'ws-marketing-1', workspaceRole: 'editor' }],
        status: 'pending',
        expiresAt: new Date(Date.now() + 1000000),
        save: jest.fn().mockResolvedValue(true),
      };
      jest.spyOn(OrganizationInvitationModel, 'findOne').mockResolvedValue(mockInvite);

      jest.spyOn(OrganizationMembershipModel, 'findOne').mockResolvedValue(null);
      const orgMemSpy = jest.spyOn(OrganizationMembershipModel, 'create').mockResolvedValue({} as any);
      const wsMemSpy = jest.spyOn(WorkspaceMembershipModel, 'findOneAndUpdate').mockResolvedValue({} as any);
      jest.spyOn(OrganizationModel, 'updateOne').mockResolvedValue({} as any);
      jest.spyOn(OutboxEventModel, 'create').mockResolvedValue({} as any);

      const token = tokenService.generateAccessToken({
        userId: correctUser._id,
        email: correctUser.email,
        sessionId: 'sess-1',
      });

      const res = await fetch(`${baseUrl}/api/v1/invitations/${rawToken}/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      expect(res.status).toBe(200);
      expect(mockInvite.status).toBe('accepted');
      expect(orgMemSpy).toHaveBeenCalled();
      expect(wsMemSpy).toHaveBeenCalledWith(
        { organizationId: 'org-1', workspaceId: 'ws-marketing-1', userId: 'u-correct-1' },
        expect.objectContaining({ workspaceRole: 'editor' }),
        expect.any(Object)
      );
    });
  });
});
