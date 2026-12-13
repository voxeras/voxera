import { UserModel } from '@voxera/db/models/user.model';
import { OrganizationMembershipModel } from '@voxera/db/models/organization-membership.model';
import { AuditLogModel } from '@voxera/db/models/audit-log.model';
import { auditEntry } from '../audit/audit-entry';
import { NotFoundError, BadRequestError } from '../../common/errors';
import { entitlementService } from '../billing/entitlement.service';

export interface ScimUserResource {
  schemas: string[];
  id: string;
  userName: string;
  name: {
    givenName: string;
    familyName: string;
    formatted?: string;
  };
  emails: Array<{ value: string; primary: boolean; type?: string }>;
  active: boolean;
  meta: {
    resourceType: 'User';
    created: string;
    lastModified: string;
    location: string;
  };
}

export class ScimService {
  /**
   * Translates internal User model to RFC 7644 SCIM 2.0 User schema.
   */
  public toScimUser(user: any, isActive = true): ScimUserResource {
    return {
      schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
      id: user._id.toString(),
      userName: user.email,
      name: {
        givenName: user.firstName,
        familyName: user.lastName,
        formatted: `${user.firstName} ${user.lastName}`.trim(),
      },
      emails: [{ value: user.email, primary: true, type: 'work' }],
      active: user.status === 'active' && isActive,
      meta: {
        resourceType: 'User',
        created: (user.createdAt || new Date()).toISOString(),
        lastModified: (user.updatedAt || new Date()).toISOString(),
        location: `/scim/v2/Users/${user._id.toString()}`,
      },
    };
  }

  /**
   * GET /scim/v2/Users
   */
  public async listUsers(organizationId: string, startIndex = 1, count = 100) {
    const memberships = await OrganizationMembershipModel.find({
      organizationId,
    })
      .skip(Math.max(0, startIndex - 1))
      .limit(count);

    const userIds = memberships.map((m) => m.userId);
    const users = await UserModel.find({ _id: { $in: userIds } });

    const totalResults = await OrganizationMembershipModel.countDocuments({ organizationId });

    const resources = users.map((u) => {
      const mem = memberships.find((m) => m.userId === u._id.toString());
      const isMemberActive = mem?.status === 'active';
      return this.toScimUser(u, isMemberActive);
    });

    return {
      schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
      totalResults,
      startIndex,
      itemsPerPage: resources.length,
      Resources: resources,
    };
  }

  /**
   * GET /scim/v2/Users/:id
   */
  public async getUser(organizationId: string, userId: string): Promise<ScimUserResource> {
    const membership = await OrganizationMembershipModel.findOne({
      organizationId,
      userId,
    });

    if (!membership) {
      throw new NotFoundError('User not found in organization');
    }

    const user = await UserModel.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    return this.toScimUser(user, membership.status === 'active');
  }

  /**
   * POST /scim/v2/Users (Provision new user)
   */
  public async createUser(organizationId: string, body: any): Promise<ScimUserResource> {
    const email = body.userName || body.emails?.[0]?.value;
    if (!email) {
      throw new BadRequestError('userName or primary email is required');
    }

    const firstName = body.name?.givenName || 'SCIM';
    const lastName = body.name?.familyName || 'User';
    const active = body.active !== undefined ? body.active : true;

    let user = await UserModel.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      user = await UserModel.create({
        email: email.toLowerCase().trim(),
        emailVerified: true,
        firstName,
        lastName,
        status: active ? 'active' : 'suspended',
        passwordHash: null,
      });
    }

    let membership = await OrganizationMembershipModel.findOne({
      organizationId,
      userId: user._id.toString(),
    });

    if (!membership) {
      await entitlementService.assertRoom(organizationId, 'members');
      membership = await OrganizationMembershipModel.create({
        organizationId,
        userId: user._id.toString(),
        orgRole: 'member',
        status: active ? 'active' : 'suspended',
        joinedAt: new Date(),
      });
    } else {
      membership.status = active ? 'active' : 'suspended';
      await membership.save();
    }

    await AuditLogModel.create(auditEntry({
      organizationId,
      userId: user._id.toString(),
      action: 'enterprise.scim.user_provisioned',
      resourceType: 'scim_user',
      resourceId: user._id.toString(),
      details: { email },
    }));

    return this.toScimUser(user, active);
  }

  /**
   * PATCH /scim/v2/Users/:id (Update attributes or deactivate)
   */
  public async patchUser(organizationId: string, userId: string, operations: any[]): Promise<ScimUserResource> {
    const membership = await OrganizationMembershipModel.findOne({
      organizationId,
      userId,
    });

    if (!membership) {
      throw new NotFoundError('User not found in organization');
    }

    const user = await UserModel.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    for (const op of operations) {
      if (op.op?.toLowerCase() === 'replace') {
        if (op.value?.active !== undefined) {
          membership.status = op.value.active ? 'active' : 'suspended';
          await membership.save();
        }
        if (op.value?.['name.givenName']) {
          user.firstName = op.value['name.givenName'];
        }
        if (op.value?.['name.familyName']) {
          user.lastName = op.value['name.familyName'];
        }
      }
    }

    await user.save();

    return this.toScimUser(user, membership.status === 'active');
  }

  /**
   * DELETE /scim/v2/Users/:id (Deprovision user from organization)
   */
  public async deleteUser(organizationId: string, userId: string): Promise<void> {
    const membership = await OrganizationMembershipModel.findOne({
      organizationId,
      userId,
    });

    if (!membership) {
      throw new NotFoundError('User not found in organization');
    }

    membership.status = 'suspended';
    await membership.save();

    await AuditLogModel.create(auditEntry({
      organizationId,
      userId,
      action: 'enterprise.scim.user_deprovisioned',
      resourceType: 'scim_user',
      resourceId: userId,
    }));
  }
}

export const scimService = new ScimService();
