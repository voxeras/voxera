import http from 'http';
import { createApp } from '../src/app';
import { UserModel } from '../src/database/models/user.model';
import { OrganizationModel } from '../src/database/models/organization.model';
import { OrganizationMembershipModel } from '../src/database/models/organization-membership.model';
import { WorkspaceModel } from '../src/database/models/workspace.model';
import { WorkspaceMembershipModel } from '../src/database/models/workspace-membership.model';
import { OutboxEventModel } from '../src/database/models/outbox-event.model';
import { tokenService } from '../src/modules/auth/token.service';

describe('Organizations & Memberships Endpoints (Phase 3.1 Suite)', () => {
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

  describe('POST /api/v1/organizations (Creation & Policy Enforcement)', () => {
    it('should reject organization creation if user email is not verified (when enforcement is on)', async () => {
      // Verification is opt-in per deployment (ENFORCE_EMAIL_VERIFICATION) so onboarding isn't blocked.
      const previous = process.env.ENFORCE_EMAIL_VERIFICATION;
      process.env.ENFORCE_EMAIL_VERIFICATION = 'true';
      const unverifiedUser: any = {
        _id: 'u-unverified-1',
        email: 'unverified@voxera.io',
        status: 'active',
        platformRole: 'user',
        emailVerified: false,
      };
      jest.spyOn(UserModel, 'findById').mockResolvedValue(unverifiedUser);

      const token = tokenService.generateAccessToken({
        userId: unverifiedUser._id,
        email: unverifiedUser.email,
        sessionId: 'sess-1',
      });

      const res = await fetch(`${baseUrl}/api/v1/organizations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: 'Acme Corp' }),
      });

      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.error.message).toContain('Email address must be verified');
      process.env.ENFORCE_EMAIL_VERIFICATION = previous;
    });

    it('should create organization atomically with owner membership and default workspace', async () => {
      const verifiedUser: any = {
        _id: 'u-verified-1',
        email: 'owner@acme.com',
        firstName: 'Alice',
        lastName: 'Owner',
        status: 'active',
        platformRole: 'user',
        emailVerified: true,
      };
      jest.spyOn(UserModel, 'findById').mockResolvedValue(verifiedUser);
      jest.spyOn(OrganizationModel, 'findOne').mockResolvedValue(null);

      const mockOrg: any = {
        _id: 'org-new-1',
        name: 'Acme Corp',
        slug: 'acme-corp',
        ownerId: verifiedUser._id,
      };
      jest.spyOn(OrganizationModel, 'create').mockResolvedValue(mockOrg as any);
      const orgMemSpy = jest.spyOn(OrganizationMembershipModel, 'create').mockResolvedValue({} as any);
      const wsSpy = jest.spyOn(WorkspaceModel, 'create').mockResolvedValue({ _id: 'ws-gen-1' } as any);
      const wsMemSpy = jest.spyOn(WorkspaceMembershipModel, 'create').mockResolvedValue({} as any);
      const outboxSpy = jest.spyOn(OutboxEventModel, 'create').mockResolvedValue({} as any);

      const token = tokenService.generateAccessToken({
        userId: verifiedUser._id,
        email: verifiedUser.email,
        sessionId: 'sess-1',
      });

      const res = await fetch(`${baseUrl}/api/v1/organizations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: 'Acme Corp' }),
      });

      expect(res.status).toBe(201);
      const json = await res.json();
      expect(json.data.organization.name).toBe('Acme Corp');
      expect(orgMemSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: verifiedUser._id,
          orgRole: 'owner',
          status: 'active',
        })
      );
      expect(wsSpy).toHaveBeenCalled();
      expect(wsMemSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: verifiedUser._id,
          workspaceRole: 'manager',
        })
      );
      expect(outboxSpy).toHaveBeenCalled();
    });
  });

  describe('GET /api/v1/organizations (List User Organizations)', () => {
    it('should list all organizations the user belongs to', async () => {
      const user: any = {
        _id: 'u-member-1',
        email: 'member@voxera.io',
        status: 'active',
        platformRole: 'user',
        emailVerified: true,
      };
      jest.spyOn(UserModel, 'findById').mockResolvedValue(user);

      const mockMemberships: any[] = [
        { organizationId: 'org-1', orgRole: 'owner', joinedAt: new Date() },
        { organizationId: 'org-2', orgRole: 'member', joinedAt: new Date() },
      ];
      jest.spyOn(OrganizationMembershipModel, 'find').mockReturnValue({
        sort: jest.fn().mockResolvedValue(mockMemberships),
      } as any);

      const mockOrgs: any[] = [
        { _id: 'org-1', name: 'Org 1', slug: 'org-1', planId: 'business' },
        { _id: 'org-2', name: 'Org 2', slug: 'org-2', planId: 'free' },
      ];
      jest.spyOn(OrganizationModel, 'find').mockResolvedValue(mockOrgs as any);

      const token = tokenService.generateAccessToken({
        userId: user._id,
        email: user.email,
        sessionId: 'sess-1',
      });

      const res = await fetch(`${baseUrl}/api/v1/organizations`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data).toHaveLength(2);
      expect(json.data[0].orgRole).toBe('owner');
      expect(json.data[1].orgRole).toBe('member');
    });
  });

  describe('Ownership Transfer & Consistency (Zero Drift)', () => {
    it('POST /api/v1/organizations/:id/transfer-ownership atomically updates old owner, new owner, and org.ownerId', async () => {
      const currentOwner: any = {
        _id: 'owner-1',
        email: 'owner@org.com',
        status: 'active',
        emailVerified: true,
      };
      const newOwnerId = '507f1f77bcf86cd799439011';
      jest.spyOn(UserModel, 'findById').mockResolvedValue(currentOwner);

      const mockOrg: any = {
        _id: 'org-transfer-1',
        name: 'Transfer Org',
        ownerId: 'owner-1',
        save: jest.fn().mockResolvedValue(true),
      };
      jest.spyOn(OrganizationModel, 'findOne').mockResolvedValue(mockOrg);
      jest.spyOn(OrganizationModel, 'findById').mockResolvedValue(mockOrg);

      const currentOwnerMembership: any = {
        organizationId: 'org-transfer-1',
        userId: 'owner-1',
        orgRole: 'owner',
        status: 'active',
        save: jest.fn().mockResolvedValue(true),
      };

      const newOwnerMembership: any = {
        organizationId: 'org-transfer-1',
        userId: newOwnerId,
        orgRole: 'admin',
        status: 'active',
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(OrganizationMembershipModel, 'findOne').mockImplementation((query: any) => {
        if (query?.userId === 'owner-1' && query?.orgRole === 'owner') {
          return Promise.resolve(currentOwnerMembership);
        }
        if (query?.userId === 'owner-1') {
          return Promise.resolve(currentOwnerMembership);
        }
        if (query?.userId === newOwnerId) {
          return Promise.resolve(newOwnerMembership);
        }
        return Promise.resolve(null);
      });

      const outboxSpy = jest.spyOn(OutboxEventModel, 'create').mockResolvedValue({} as any);

      const token = tokenService.generateAccessToken({
        userId: currentOwner._id,
        email: currentOwner.email,
        sessionId: 'sess-1',
      });

      const res = await fetch(`${baseUrl}/api/v1/organizations/org-transfer-1/transfer-ownership`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          newOwnerUserId: newOwnerId,
        }),
      });

      expect(res.status).toBe(200);
      // Verify all 3 records were updated without drift:
      // 1. Old owner demoted to admin
      expect(currentOwnerMembership.orgRole).toBe('admin');
      expect(currentOwnerMembership.save).toHaveBeenCalled();
      // 2. New owner promoted to owner
      expect(newOwnerMembership.orgRole).toBe('owner');
      expect(newOwnerMembership.save).toHaveBeenCalled();
      // 3. Organization denormalized ownerId updated
      expect(mockOrg.ownerId).toBe(newOwnerId);
      expect(mockOrg.save).toHaveBeenCalled();
      // 4. Outbox event emitted
      expect(outboxSpy).toHaveBeenCalled();
    });

    it('DELETE /api/v1/organizations/:id/members/:memberId prevents removing the organization owner', async () => {
      const ownerUser: any = {
        _id: 'owner-1',
        email: 'owner@org.com',
        status: 'active',
        emailVerified: true,
      };
      jest.spyOn(UserModel, 'findById').mockResolvedValue(ownerUser);

      jest.spyOn(OrganizationModel, 'findOne').mockResolvedValue({
        _id: 'org-1',
        ownerId: 'owner-1',
      } as any);
      jest.spyOn(OrganizationModel, 'findById').mockResolvedValue({
        _id: 'org-1',
        ownerId: 'owner-1',
      } as any);

      jest.spyOn(OrganizationMembershipModel, 'findOne')
        .mockResolvedValueOnce({
          organizationId: 'org-1',
          userId: 'owner-1',
          orgRole: 'owner',
          status: 'active',
        } as any)
        .mockResolvedValueOnce({
          _id: 'mem-owner',
          organizationId: 'org-1',
          userId: 'owner-1',
          orgRole: 'owner',
        } as any);

      jest.spyOn(OrganizationMembershipModel, 'countDocuments').mockResolvedValue(0);

      const token = tokenService.generateAccessToken({
        userId: ownerUser._id,
        email: ownerUser.email,
        sessionId: 'sess-1',
      });

      const res = await fetch(`${baseUrl}/api/v1/organizations/org-1/members/mem-owner`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.error.message).toContain('Cannot remove the organization owner');
    });
  });
});
