import { scimService } from '../src/modules/scim/scim.service';
import { UserModel } from '../src/database/models/user.model';
import { OrganizationMembershipModel } from '../src/database/models/organization-membership.model';
import { AuditLogModel } from '../src/database/models/audit-log.model';

jest.mock('../src/database/models/user.model', () => {
  const users = new Map<string, any>();
  return {
    UserModel: {
      find: jest.fn().mockImplementation((q: any) => {
        const ids = q._id.$in;
        return Promise.resolve(ids.map((id: string) => users.get(id)).filter(Boolean));
      }),
      findById: jest.fn().mockImplementation((id: string) => Promise.resolve(users.get(id) || null)),
      findOne: jest.fn().mockImplementation((q: any) => {
        for (const u of users.values()) {
          if (u.email === q.email) return Promise.resolve(u);
        }
        return Promise.resolve(null);
      }),
      create: jest.fn().mockImplementation((u: any) => {
        const id = `user-${Date.now()}`;
        const item = {
          _id: id,
          ...u,
          save: jest.fn().mockResolvedValue(true),
          toObject: () => item,
        };
        users.set(id, item);
        return Promise.resolve(item);
      }),
    },
  };
});

jest.mock('../src/database/models/organization-membership.model', () => {
  const memberships = new Map<string, any>();
  return {
    OrganizationMembershipModel: {
      find: jest.fn().mockImplementation((q: any) => ({
        skip: () => ({
          limit: () =>
            Promise.resolve(
              Array.from(memberships.values()).filter((m) => m.organizationId === q.organizationId)
            ),
        }),
      })),
      findOne: jest.fn().mockImplementation((q: any) => {
        for (const m of memberships.values()) {
          if (m.organizationId === q.organizationId && m.userId === q.userId) {
            return Promise.resolve(m);
          }
        }
        return Promise.resolve(null);
      }),
      countDocuments: jest.fn().mockResolvedValue(1),
      create: jest.fn().mockImplementation((m: any) => {
        const id = `mem-${Date.now()}`;
        const item = { _id: id, ...m, save: jest.fn().mockResolvedValue(true) };
        memberships.set(id, item);
        return Promise.resolve(item);
      }),
    },
  };
});

jest.mock('../src/database/models/audit-log.model', () => ({
  AuditLogModel: {
    create: jest.fn().mockResolvedValue({ _id: 'audit-1' }),
  },
}));

describe('Phase 10: SCIM 2.0 Provisioning Protocol', () => {
  const orgId = 'org-scim-test';

  it('should provision a new user in SCIM 2.0 RFC 7644 format', async () => {
    const scimUser = await scimService.createUser(orgId, {
      userName: 'scim.john@acme.com',
      name: {
        givenName: 'John',
        familyName: 'Doe',
      },
      emails: [{ value: 'scim.john@acme.com', primary: true }],
      active: true,
    });

    expect(scimUser.schemas).toContain('urn:ietf:params:scim:schemas:core:2.0:User');
    expect(scimUser.userName).toBe('scim.john@acme.com');
    expect(scimUser.name.formatted).toBe('John Doe');
    expect(scimUser.active).toBe(true);
    expect(scimUser.meta.resourceType).toBe('User');
    expect(AuditLogModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'enterprise.scim.user_provisioned' })
    );
  });

  it('should format list response with RFC 7644 schema metadata', async () => {
    const list = await scimService.listUsers(orgId, 1, 10);
    expect(list.schemas).toContain('urn:ietf:params:scim:api:messages:2.0:ListResponse');
    expect(list.totalResults).toBeGreaterThanOrEqual(1);
    expect(list.Resources.length).toBeGreaterThanOrEqual(1);
  });

  it('should patch user active status to false (deactivate)', async () => {
    const list = await scimService.listUsers(orgId, 1, 10);
    const user = list.Resources[0];

    const patched = await scimService.patchUser(orgId, user.id, [
      { op: 'replace', value: { active: false } },
    ]);

    expect(patched.active).toBe(false);
  });
});
