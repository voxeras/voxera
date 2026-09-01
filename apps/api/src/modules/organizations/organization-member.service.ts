import { OrganizationMembershipModel } from '../../database/models/organization-membership.model';
import { WorkspaceMembershipModel } from '../../database/models/workspace-membership.model';
import { OrganizationModel } from '../../database/models/organization.model';
import { UserModel } from '../../database/models/user.model';
import { OutboxEventModel } from '../../database/models/outbox-event.model';
import { NotFoundError } from '../../common/errors/not-found-error';
import { ForbiddenError } from '../../common/errors/forbidden-error';
import { randomUUID } from 'crypto';
import type { UpdateOrgMemberInput } from '@voxera/validation';

export class OrganizationMemberService {
  /**
   * Lists all members of an organization with profile info.
   */
  async listMembers(organizationId: string) {
    const memberships = await OrganizationMembershipModel.find({
      organizationId,
    }).sort({ joinedAt: 1 });

    const userIds = memberships.map((m) => m.userId);
    const users = await UserModel.find({ _id: { $in: userIds } });
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));

    return memberships.map((m) => {
      const u = userMap.get(m.userId);
      return {
        id: m._id.toString(),
        userId: m.userId,
        email: u?.email || 'unknown',
        firstName: u?.firstName || '',
        lastName: u?.lastName || '',
        avatar: u?.avatar || null,
        orgRole: m.orgRole,
        status: m.status,
        joinedAt: m.joinedAt,
      };
    });
  }

  /**
   * Updates an organization member's role or status.
   */
  async updateMember(
    organizationId: string,
    memberId: string,
    input: UpdateOrgMemberInput,
    _operatorUserId: string
  ) {
    const membership = await OrganizationMembershipModel.findOne({
      _id: memberId,
      organizationId,
    });

    if (!membership) {
      throw new NotFoundError('Organization member not found');
    }

    // Authoritative check: protect active owners from unauthorized demotion/suspension
    if (membership.orgRole === 'owner' && input.orgRole && input.orgRole !== 'owner') {
      throw new ForbiddenError(
        'Cannot demote the organization owner. Use the ownership transfer flow.'
      );
    }

    if (membership.orgRole === 'owner' && input.status === 'suspended') {
      throw new ForbiddenError('Cannot suspend the organization owner.');
    }

    if (input.orgRole) membership.orgRole = input.orgRole;
    if (input.status) membership.status = input.status;

    await membership.save();

    return membership;
  }

  /**
   * Removes a member from an organization and all its workspaces.
   */
  async removeMember(
    organizationId: string,
    memberId: string,
    operatorUserId: string
  ): Promise<void> {
    const membership = await OrganizationMembershipModel.findOne({
      _id: memberId,
      organizationId,
    });

    if (!membership) {
      throw new NotFoundError('Organization member not found');
    }

    // Protect final owner from removal
    if (membership.orgRole === 'owner') {
      const otherOwners = await OrganizationMembershipModel.countDocuments({
        organizationId,
        orgRole: 'owner',
        status: 'active',
        _id: { $ne: memberId },
      });

      if (otherOwners === 0) {
        throw new ForbiddenError(
          'Cannot remove the organization owner. Transfer ownership before removing this user.'
        );
      }
    }

    const removedUserId = membership.userId;

    // Remove organization membership
    await OrganizationMembershipModel.deleteOne({ _id: memberId });

    // Remove all workspace memberships in this organization
    await WorkspaceMembershipModel.deleteMany({
      organizationId,
      userId: removedUserId,
    });

    // Decrement member count
    await OrganizationModel.updateOne(
      { _id: organizationId },
      { $inc: { 'usageCounters.members': -1 } }
    );

    // Emit event
    await OutboxEventModel.create({
      eventType: 'organization.member_removed',
      payload: {
        organizationId,
        userId: removedUserId,
        removedBy: operatorUserId,
      },
      metadata: {
        eventId: randomUUID(),
        correlationId: randomUUID(),
        causationId: null,
        source: 'organization-member-service',
        organizationId,
        userId: operatorUserId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });
  }

  /**
   * Allows an authenticated user to leave an organization.
   */
  async leaveOrganization(organizationId: string, userId: string): Promise<void> {
    const membership = await OrganizationMembershipModel.findOne({
      organizationId,
      userId,
      status: 'active',
    });

    if (!membership) {
      throw new NotFoundError('You are not a member of this organization');
    }

    if (membership.orgRole === 'owner') {
      const otherOwners = await OrganizationMembershipModel.countDocuments({
        organizationId,
        orgRole: 'owner',
        status: 'active',
        userId: { $ne: userId },
      });

      if (otherOwners === 0) {
        throw new ForbiddenError(
          'Organization owner cannot leave the organization. Transfer ownership first.'
        );
      }
    }

    await this.removeMember(organizationId, membership._id.toString(), userId);
  }
}

export const organizationMemberService = new OrganizationMemberService();
