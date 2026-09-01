import { WorkspaceMembershipModel } from '../../database/models/workspace-membership.model';
import { OrganizationMembershipModel } from '../../database/models/organization-membership.model';
import { UserModel } from '../../database/models/user.model';
import { OutboxEventModel } from '../../database/models/outbox-event.model';
import { NotFoundError } from '../../common/errors/not-found-error';
import { ConflictError } from '../../common/errors/conflict-error';
import { ForbiddenError } from '../../common/errors/forbidden-error';
import { randomUUID } from 'crypto';
import type { AddWorkspaceMemberInput, UpdateWorkspaceMemberInput } from '@voxera/validation';

export class WorkspaceMemberService {
  /**
   * Lists all members assigned to a workspace with profile details.
   */
  async listWorkspaceMembers(organizationId: string, workspaceId: string) {
    const memberships = await WorkspaceMembershipModel.find({
      organizationId,
      workspaceId,
    });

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
        workspaceRole: m.workspaceRole,
        joinedAt: (m as any).createdAt,
      };
    });
  }

  /**
   * Adds a user to a workspace.
   * Requirement: User MUST already be an active member of the organization!
   */
  async addWorkspaceMember(
    organizationId: string,
    workspaceId: string,
    input: AddWorkspaceMemberInput,
    operatorUserId: string
  ) {
    // 1. Verify organization membership prerequisite
    const orgMembership = await OrganizationMembershipModel.findOne({
      organizationId,
      userId: input.userId,
      status: 'active',
    });

    if (!orgMembership) {
      throw new ForbiddenError(
        'User must be an active member of the organization before being added to a workspace'
      );
    }

    // 2. Check for duplicate workspace membership
    const existing = await WorkspaceMembershipModel.findOne({
      organizationId,
      workspaceId,
      userId: input.userId,
    });

    if (existing) {
      throw new ConflictError('User is already assigned to this workspace');
    }

    const membership = await WorkspaceMembershipModel.create({
      organizationId,
      workspaceId,
      userId: input.userId,
      workspaceRole: input.workspaceRole,
    });

    // 3. Emit outbox event
    await OutboxEventModel.create({
      eventType: 'workspace.member_added',
      payload: {
        organizationId,
        workspaceId,
        userId: input.userId,
        workspaceRole: input.workspaceRole,
        addedBy: operatorUserId,
      },
      metadata: {
        eventId: randomUUID(),
        correlationId: randomUUID(),
        causationId: null,
        source: 'workspace-member-service',
        organizationId,
        workspaceId,
        userId: operatorUserId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return membership;
  }

  /**
   * Updates a workspace member's role.
   */
  async updateWorkspaceMemberRole(
    organizationId: string,
    workspaceId: string,
    memberId: string,
    input: UpdateWorkspaceMemberInput
  ) {
    const membership = await WorkspaceMembershipModel.findOne({
      _id: memberId,
      organizationId,
      workspaceId,
    });

    if (!membership) {
      throw new NotFoundError('Workspace membership not found');
    }

    membership.workspaceRole = input.workspaceRole;
    await membership.save();

    return membership;
  }

  /**
   * Removes a member from a workspace.
   */
  async removeWorkspaceMember(
    organizationId: string,
    workspaceId: string,
    memberId: string,
    operatorUserId: string
  ): Promise<void> {
    const membership = await WorkspaceMembershipModel.findOne({
      _id: memberId,
      organizationId,
      workspaceId,
    });

    if (!membership) {
      throw new NotFoundError('Workspace membership not found');
    }

    const targetUserId = membership.userId;
    await WorkspaceMembershipModel.deleteOne({ _id: memberId });

    // Emit event
    await OutboxEventModel.create({
      eventType: 'workspace.member_removed',
      payload: {
        organizationId,
        workspaceId,
        userId: targetUserId,
        removedBy: operatorUserId,
      },
      metadata: {
        eventId: randomUUID(),
        correlationId: randomUUID(),
        causationId: null,
        source: 'workspace-member-service',
        organizationId,
        workspaceId,
        userId: operatorUserId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });
  }
}

export const workspaceMemberService = new WorkspaceMemberService();
