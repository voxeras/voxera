import { WorkspaceModel, IWorkspaceDocument } from '../../database/models/workspace.model';
import { WorkspaceMembershipModel } from '../../database/models/workspace-membership.model';
import { OrganizationModel } from '../../database/models/organization.model';
import { OutboxEventModel } from '../../database/models/outbox-event.model';
import { generateSlug, generateUniqueSlug } from '@voxera/utils';
import { ConflictError } from '../../common/errors/conflict-error';
import { NotFoundError } from '../../common/errors/not-found-error';
import { randomUUID } from 'crypto';
import type { CreateWorkspaceInput, UpdateWorkspaceInput } from '@voxera/validation';
import { entitlementService } from '../billing/entitlement.service';
import type { OrgRole } from '@voxera/types';

export class WorkspaceService {
  /**
   * Creates a new workspace scoped to the organization.
   */
  async createWorkspace(
    organizationId: string,
    createdByUserId: string,
    input: CreateWorkspaceInput
  ): Promise<IWorkspaceDocument> {
    await entitlementService.assertRoom(organizationId, 'workspaces');
    let slug = input.slug ? generateSlug(input.slug) : generateSlug(input.name);

    // Check slug uniqueness within this organization
    const existing = await WorkspaceModel.findOne({
      organizationId,
      slug,
      deletedAt: null,
    });

    if (existing) {
      if (input.slug) {
        throw new ConflictError(
          `Workspace slug '${slug}' is already in use in this organization`
        );
      }
      slug = generateUniqueSlug(input.name);
    }

    const workspace = await WorkspaceModel.create({
      organizationId,
      name: input.name,
      slug,
      description: input.description || null,
      color: input.color || null,
      settings: input.settings || { timezone: 'UTC', defaultApprovalWorkflowId: null },
      createdBy: createdByUserId,
    });

    const workspaceId = workspace._id.toString();

    // Assign creator as manager on the workspace
    await WorkspaceMembershipModel.create({
      userId: createdByUserId,
      organizationId,
      workspaceId,
      workspaceRole: 'manager',
    });

    // Increment organization workspace counter
    await OrganizationModel.updateOne(
      { _id: organizationId },
      { $inc: { 'usageCounters.workspaces': 1 } }
    );

    // Emit event
    await OutboxEventModel.create({
      eventType: 'workspace.created',
      payload: {
        organizationId,
        workspaceId,
        name: workspace.name,
        slug: workspace.slug,
        createdBy: createdByUserId,
      },
      metadata: {
        eventId: randomUUID(),
        correlationId: randomUUID(),
        causationId: null,
        source: 'workspace-service',
        organizationId,
        workspaceId,
        userId: createdByUserId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return workspace;
  }

  /**
   * Retrieves accessible workspaces for a user in an organization.
   */
  async getOrganizationWorkspaces(
    organizationId: string,
    userId: string,
    orgRole: OrgRole
  ) {
    if (orgRole === 'owner' || orgRole === 'admin') {
      // Owners & Admins can access all workspaces in their organization
      const allWorkspaces = await WorkspaceModel.find({
        organizationId,
        deletedAt: null,
      }).sort({ createdAt: 1 });

      return allWorkspaces.map((w) => ({
        _id: w._id.toString(),
        id: w._id.toString(),
        organizationId: w.organizationId,
        name: w.name,
        slug: w.slug,
        description: w.description,
        color: w.color,
        settings: w.settings,
        workspaceRole: 'manager',
        createdAt: (w as any).createdAt,
      }));
    }

    // Regular members only see workspaces they are explicitly assigned to
    const wsMemberships = await WorkspaceMembershipModel.find({
      organizationId,
      userId,
    });

    const wsIds = wsMemberships.map((m) => m.workspaceId);
    const workspaces = await WorkspaceModel.find({
      _id: { $in: wsIds },
      organizationId,
      deletedAt: null,
    }).sort({ createdAt: 1 });

    const roleMap = new Map(wsMemberships.map((m) => [m.workspaceId, m.workspaceRole]));

    return workspaces.map((w) => ({
      _id: w._id.toString(),
      id: w._id.toString(),
      organizationId: w.organizationId,
      name: w.name,
      slug: w.slug,
      description: w.description,
      color: w.color,
      settings: w.settings,
      workspaceRole: roleMap.get(w._id.toString()) || 'viewer',
      createdAt: (w as any).createdAt,
    }));
  }

  /**
   * Retrieves a single workspace with explicit tenant scoping.
   */
  async getWorkspaceById(
    organizationId: string,
    workspaceId: string
  ): Promise<IWorkspaceDocument> {
    const workspace = await WorkspaceModel.findOne({
      _id: workspaceId,
      organizationId,
      deletedAt: null,
    });

    if (!workspace) {
      throw new NotFoundError('Workspace not found in this organization');
    }

    return workspace;
  }

  /**
   * Updates workspace details.
   */
  async updateWorkspace(
    organizationId: string,
    workspaceId: string,
    input: UpdateWorkspaceInput
  ): Promise<IWorkspaceDocument> {
    const workspace = await this.getWorkspaceById(organizationId, workspaceId);

    if (input.name !== undefined) workspace.name = input.name;
    if (input.description !== undefined) workspace.description = input.description;
    if (input.color !== undefined) workspace.color = input.color;
    if (input.settings !== undefined) {
      workspace.settings = {
        ...workspace.settings,
        ...input.settings,
      };
    }

    await workspace.save();
    return workspace;
  }

  /**
   * Soft deletes a workspace and cleans up memberships.
   */
  async deleteWorkspace(organizationId: string, workspaceId: string): Promise<void> {
    const workspace = await this.getWorkspaceById(organizationId, workspaceId);

    workspace.deletedAt = new Date();
    await workspace.save();

    await WorkspaceMembershipModel.deleteMany({
      organizationId,
      workspaceId,
    });

    await OrganizationModel.updateOne(
      { _id: organizationId },
      { $inc: { 'usageCounters.workspaces': -1 } }
    );
  }
}

export const workspaceService = new WorkspaceService();
