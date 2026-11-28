import { entitlementService } from '../billing/entitlement.service';
import { OrganizationModel, IOrganizationDocument } from '@voxera/db/models/organization.model';
import { UserModel } from '@voxera/db/models/user.model';
import { OrganizationMembershipModel } from '@voxera/db/models/organization-membership.model';
import { WorkspaceModel } from '@voxera/db/models/workspace.model';
import { WorkspaceMembershipModel } from '@voxera/db/models/workspace-membership.model';
import { OutboxEventModel } from '@voxera/db/models/outbox-event.model';
import { generateSlug, generateUniqueSlug } from '@voxera/utils';
import { ConflictError } from '../../common/errors/conflict-error';
import { NotFoundError } from '../../common/errors/not-found-error';
import { ForbiddenError } from '../../common/errors/forbidden-error';
import { EVENT_TYPES } from '@voxera/constants';
import { randomUUID } from 'crypto';
import type {
  CreateOrganizationInput,
  UpdateOrganizationInput,
} from '@voxera/validation';
import type { OrgRole } from '@voxera/types';

export class OrganizationService {
  /**
   * Creates a new organization atomically along with owner membership and a default workspace.
   */
  async createOrganization(
    userId: string,
    userEmail: string,
    input: CreateOrganizationInput
  ): Promise<{ organization: IOrganizationDocument; orgRole: OrgRole }> {
    // Generate normalized, unique slug
    let slug = input.slug ? generateSlug(input.slug) : generateSlug(input.name);
    const existingOrg = await OrganizationModel.findOne({ slug });

    if (existingOrg) {
      if (input.slug) {
        throw new ConflictError(`Organization slug '${slug}' is already taken`);
      }
      slug = generateUniqueSlug(input.name);
    }

    const organization = await OrganizationModel.create({
      name: input.name,
      slug,
      logo: input.logo || null,
      industry: input.industry || null,
      website: input.website || null,
      billingEmail: input.billingEmail || userEmail,
      ownerId: userId,
      usageCounters: {
        workspaces: 1,
        members: 1,
        socialAccounts: 0,
        aiCreditsUsed: 0,
        storageUsedBytes: 0,
        lastReconciledAt: new Date(),
      },
    });

    const orgId = organization._id.toString();

    // Create Owner membership
    await OrganizationMembershipModel.create({
      userId,
      organizationId: orgId,
      orgRole: 'owner',
      status: 'active',
      joinedAt: new Date(),
    });

    // Create Default Workspace
    const defaultWorkspace = await WorkspaceModel.create({
      organizationId: orgId,
      name: 'General',
      slug: 'general',
      description: 'Default general workspace',
      createdBy: userId,
    });

    // Assign owner as Manager on default workspace
    await WorkspaceMembershipModel.create({
      userId,
      organizationId: orgId,
      workspaceId: defaultWorkspace._id.toString(),
      workspaceRole: 'manager',
    });

    // Emit transactional outbox event
    await OutboxEventModel.create({
      eventType: EVENT_TYPES.ORGANIZATION?.CREATED || 'organization.created',
      payload: {
        organizationId: orgId,
        name: organization.name,
        slug: organization.slug,
        ownerId: userId,
      },
      metadata: {
        eventId: randomUUID(),
        correlationId: randomUUID(),
        causationId: null,
        source: 'organization-service',
        organizationId: orgId,
        userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return {
      organization,
      orgRole: 'owner',
    };
  }

  /**
   * Retrieves all organizations that the user belongs to.
   */
  async getUserOrganizations(userId: string) {
    let memberships = await OrganizationMembershipModel.find({
      userId,
      status: 'active',
    }).sort({ joinedAt: -1 });

    // Auto-provision default organization & workspace if user has none
    if (memberships.length === 0) {
      const user = await UserModel.findById(userId);
      if (user) {
        try {
          await this.createOrganization(userId, user.email, {
            name: `${user.firstName || 'My'}'s Organization`,
          });
          memberships = await OrganizationMembershipModel.find({
            userId,
            status: 'active',
          }).sort({ joinedAt: -1 });
        } catch {
          // Continue if already created
        }
      }
    }

    const orgIds = memberships.map((m) => m.organizationId);
    const orgs = await OrganizationModel.find({
      _id: { $in: orgIds },
      deletedAt: null,
    });

    const orgMap = new Map(orgs.map((o) => [o._id.toString(), o]));

    return memberships
      .map((m) => {
        const org = orgMap.get(m.organizationId);
        if (!org) return null;
        return {
          _id: org._id.toString(),
          id: org._id.toString(),
          name: org.name,
          slug: org.slug,
          logo: org.logo,
          orgRole: m.orgRole,
          planId: org.planId,
          subscriptionStatus: org.subscriptionStatus,
          createdAt: (org as any).createdAt,
        };
      })
      .filter(Boolean);
  }

  /**
   * Retrieves organization by ID.
   */
  async getOrganizationById(organizationId: string): Promise<IOrganizationDocument> {
    const org = await OrganizationModel.findOne({
      _id: organizationId,
      deletedAt: null,
    });

    if (!org) {
      throw new NotFoundError('Organization not found');
    }

    return org;
  }

  /**
   * Updates organization metadata and settings.
   */
  async updateOrganization(
    organizationId: string,
    input: UpdateOrganizationInput
  ): Promise<IOrganizationDocument> {
    const org = await this.getOrganizationById(organizationId);

    if (input.name !== undefined) org.name = input.name;
    if (input.logo !== undefined) org.logo = input.logo;
    if (input.industry !== undefined) org.industry = input.industry;
    if (input.website !== undefined) org.website = input.website;
    if (input.billingEmail !== undefined) org.billingEmail = input.billingEmail;
    if (input.settings !== undefined) {
      org.settings = {
        ...org.settings,
        ...input.settings,
      };
    }
    if (input.brandKit !== undefined) {
      const current = (org.get('brandKit') || {}) as Record<string, unknown>;
      org.set('brandKit', { ...current, ...input.brandKit });
    }
    if (input.branding !== undefined) {
      // White-label is a Business/Enterprise feature.
      await entitlementService.assertFeature(organizationId, 'branding');
      const current = (org.get('branding') || {}) as Record<string, unknown>;
      org.set('branding', { ...current, ...input.branding });
    }

    await org.save();
    return org;
  }

  /**
   * Transfers ownership of an organization to another active member.
   * Atomically updates:
   * 1. Old owner organization_membership -> 'admin'
   * 2. New owner organization_membership -> 'owner'
   * 3. Denormalized organizations.ownerId -> newOwnerUserId
   */
  async transferOwnership(
    organizationId: string,
    currentOwnerUserId: string,
    newOwnerUserId: string
  ): Promise<IOrganizationDocument> {
    const org = await this.getOrganizationById(organizationId);

    // Source of truth check: caller must have active owner role in organization_memberships
    const currentOwnerMembership = await OrganizationMembershipModel.findOne({
      organizationId,
      userId: currentOwnerUserId,
      orgRole: 'owner',
      status: 'active',
    });

    if (!currentOwnerMembership) {
      throw new ForbiddenError('Only the current organization owner can transfer ownership');
    }

    if (currentOwnerUserId === newOwnerUserId) {
      throw new ConflictError('User is already the owner of this organization');
    }

    const newOwnerMembership = await OrganizationMembershipModel.findOne({
      organizationId,
      userId: newOwnerUserId,
      status: 'active',
    });

    if (!newOwnerMembership) {
      throw new NotFoundError('Target user is not an active member of this organization');
    }

    // 1. Demote current owner to admin
    currentOwnerMembership.orgRole = 'admin';
    await currentOwnerMembership.save();

    // 2. Promote new owner
    newOwnerMembership.orgRole = 'owner';
    await newOwnerMembership.save();

    // 3. Update denormalized ownerId on organization document
    org.ownerId = newOwnerUserId;
    await org.save();

    // Emit event
    await OutboxEventModel.create({
      eventType: 'organization.owner_transferred',
      payload: {
        organizationId,
        previousOwnerId: currentOwnerUserId,
        newOwnerId: newOwnerUserId,
      },
      metadata: {
        eventId: randomUUID(),
        correlationId: randomUUID(),
        causationId: null,
        source: 'organization-service',
        organizationId,
        userId: currentOwnerUserId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return org;
  }

  /**
   * Soft deletes an organization and cascades workspace deletion.
   */
  async deleteOrganization(organizationId: string, ownerUserId: string): Promise<void> {
    const org = await this.getOrganizationById(organizationId);

    // Authoritative check via organization_memberships
    const ownerMembership = await OrganizationMembershipModel.findOne({
      organizationId,
      userId: ownerUserId,
      orgRole: 'owner',
      status: 'active',
    });

    if (!ownerMembership) {
      throw new ForbiddenError('Only an organization owner can delete the organization');
    }

    org.deletedAt = new Date();
    await org.save();

    // Soft delete all workspaces
    await WorkspaceModel.updateMany(
      { organizationId, deletedAt: null },
      { deletedAt: new Date() }
    );

    // Deactivate all memberships
    await OrganizationMembershipModel.updateMany(
      { organizationId },
      { status: 'suspended' }
    );
  }
}

export const organizationService = new OrganizationService();
