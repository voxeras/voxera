import { ContentItemModel, IContentItemDocument } from '../../database/models/content-item.model';
import { ContentVersionModel } from '../../database/models/content-version.model';
import { PublicationModel } from '../../database/models/publication.model';
import { ApprovalRequestModel } from '../../database/models/approval-request.model';
import { OutboxEventModel } from '../../database/models/outbox-event.model';
import { NotFoundError } from '../../common/errors/not-found-error';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { ConflictError } from '../../common/errors/conflict-error';
import { EVENT_TYPES, isValidContentStatusTransition } from '@voxera/constants';
import type { TenantContext, ContentItemStatus } from '@voxera/types';
import type {
  CreateContentItemInput,
  UpdateContentItemInput,
  ContentQueryInput,
} from '@voxera/validation';
import { v4 as uuidv4 } from 'uuid';
import { WorkspaceMembershipModel } from '../../database/models/workspace-membership.model';
import { notifyUser } from '../notifications/workspace-notify';

export class ContentService {
  /**
   * Creates a canonical Content Item and its initial version 1 snapshot.
   */
  async createContentItem(
    userId: string,
    tenantContext: TenantContext,
    input: CreateContentItemInput
  ): Promise<IContentItemDocument> {
    if (!tenantContext.workspaceId) {
      throw new BadRequestError('Workspace context is required to create content');
    }

    const contentItem = await ContentItemModel.create({
      organizationId: tenantContext.organizationId,
      workspaceId: tenantContext.workspaceId,
      title: input.title,
      contentType: input.contentType || 'post',
      status: 'draft',
      createdBy: userId,
      updatedBy: userId,
      currentVersion: 1,
      campaignId: input.campaignId || null,
      labels: input.labels || [],
      tags: input.tags || [],
      notes: input.notes || null,
      metadata: input.metadata || {},
    });

    // Create initial immutable version 1 snapshot
    await ContentVersionModel.create({
      contentItemId: contentItem._id.toString(),
      organizationId: tenantContext.organizationId,
      workspaceId: tenantContext.workspaceId,
      version: 1,
      snapshot: {
        title: contentItem.title,
        contentType: contentItem.contentType,
        campaignId: contentItem.campaignId,
        labels: contentItem.labels,
        tags: contentItem.tags,
        notes: contentItem.notes,
        metadata: contentItem.metadata,
      },
      changedBy: userId,
      changeReason: 'Initial content creation',
    });

    // Transactional Outbox Event
    await OutboxEventModel.create({
      eventType: EVENT_TYPES.CONTENT_ITEM.CREATED,
      payload: {
        contentItemId: contentItem._id.toString(),
        title: contentItem.title,
        contentType: contentItem.contentType,
        status: contentItem.status,
      },
      metadata: {
        eventId: uuidv4(),
        correlationId: tenantContext.requestId,
        causationId: null,
        source: 'voxera-api',
        organizationId: tenantContext.organizationId,
        workspaceId: tenantContext.workspaceId,
        userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return contentItem;
  }

  /**
   * Updates a Content Item, increments version number, and creates a new immutable version snapshot.
   */
  async updateContentItem(
    userId: string,
    tenantContext: TenantContext,
    contentId: string,
    input: UpdateContentItemInput
  ): Promise<IContentItemDocument> {
    if (!tenantContext.workspaceId) {
      throw new BadRequestError('Workspace context is required');
    }

    const item = await ContentItemModel.findOne({
      _id: contentId,
      organizationId: tenantContext.organizationId,
      workspaceId: tenantContext.workspaceId,
      deletedAt: null,
    });

    if (!item) {
      throw new NotFoundError('Content item not found');
    }

    const nextVersion = item.currentVersion + 1;

    // Apply updates
    if (input.title !== undefined) item.title = input.title;
    if (input.contentType !== undefined) item.contentType = input.contentType;
    if (input.campaignId !== undefined) item.campaignId = input.campaignId;
    if (input.labels !== undefined) item.labels = input.labels;
    if (input.tags !== undefined) item.tags = input.tags;
    if (input.notes !== undefined) item.notes = input.notes;
    if (input.metadata !== undefined) item.metadata = { ...item.metadata, ...input.metadata };

    // If item was in_review or approved, editing content moves it back to draft / invalidates approval
    if (item.status === 'approved' || item.status === 'in_review') {
      item.status = 'draft';

      // Supersede active approval requests
      await ApprovalRequestModel.updateMany(
        {
          contentItemId: item._id.toString(),
          status: 'pending',
        },
        {
          $set: { status: 'superseded', completedAt: new Date() },
        }
      );

      // Invalidate scheduled publications since content changed
      await PublicationModel.updateMany(
        {
          contentItemId: item._id.toString(),
          status: { $in: ['scheduled', 'approved', 'ready'] },
        },
        {
          $set: {
            status: 'draft',
            dispatchState: 'pending',
            scheduledAtUtc: null,
          },
        }
      );
    }

    item.currentVersion = nextVersion;
    item.updatedBy = userId;
    await item.save();

    // Create immutable version snapshot
    await ContentVersionModel.create({
      contentItemId: item._id.toString(),
      organizationId: tenantContext.organizationId,
      workspaceId: tenantContext.workspaceId,
      version: nextVersion,
      snapshot: {
        title: item.title,
        contentType: item.contentType,
        campaignId: item.campaignId,
        labels: item.labels,
        tags: item.tags,
        notes: item.notes,
        metadata: item.metadata,
      },
      changedBy: userId,
      changeReason: input.changeReason || 'Content modification',
    });

    // Transactional Outbox Events
    await OutboxEventModel.create({
      eventType: EVENT_TYPES.CONTENT_ITEM.UPDATED,
      payload: {
        contentItemId: item._id.toString(),
        version: nextVersion,
        status: item.status,
      },
      metadata: {
        eventId: uuidv4(),
        correlationId: tenantContext.requestId,
        causationId: null,
        source: 'voxera-api',
        organizationId: tenantContext.organizationId,
        workspaceId: tenantContext.workspaceId,
        userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    await OutboxEventModel.create({
      eventType: EVENT_TYPES.CONTENT_ITEM.VERSION_CREATED,
      payload: {
        contentItemId: item._id.toString(),
        version: nextVersion,
      },
      metadata: {
        eventId: uuidv4(),
        correlationId: tenantContext.requestId,
        causationId: null,
        source: 'voxera-api',
        organizationId: tenantContext.organizationId,
        workspaceId: tenantContext.workspaceId,
        userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return item;
  }

  /**
   * Retrieves single Content Item by ID.
   */
  async getContentItem(
    tenantContext: TenantContext,
    contentId: string
  ): Promise<IContentItemDocument> {
    const filter: Record<string, unknown> = {
      _id: contentId,
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    };
    if (tenantContext.workspaceId) {
      filter.workspaceId = tenantContext.workspaceId;
    }

    const item = await ContentItemModel.findOne(filter);
    if (!item) {
      throw new NotFoundError('Content item not found');
    }
    return item;
  }

  /**
   * Lists Content Items with filtering and cursor pagination.
   */
  async listContentItems(
    tenantContext: TenantContext,
    query: ContentQueryInput
  ): Promise<{ items: IContentItemDocument[]; nextCursor: string | null; hasMore: boolean; total: number }> {
    const filter: Record<string, unknown> = {
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    };

    if (tenantContext.workspaceId) {
      filter.workspaceId = tenantContext.workspaceId;
    }
    if (query.status) filter.status = query.status;
    if (query.contentType) filter.contentType = query.contentType;
    if (query.campaignId) filter.campaignId = query.campaignId;
    if (query.createdBy) filter.createdBy = query.createdBy;
    if (query.startDate || query.endDate) {
      filter.createdAt = {};
      if (query.startDate) (filter.createdAt as any).$gte = query.startDate;
      if (query.endDate) (filter.createdAt as any).$lte = query.endDate;
    }
    if (query.search) {
      filter.title = { $regex: query.search, $options: 'i' };
    }

    const limit = query.limit || 25;
    const items = await ContentItemModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .exec();

    const hasMore = items.length > limit;
    const resultItems = hasMore ? items.slice(0, limit) : items;
    const total = await ContentItemModel.countDocuments(filter);
    const nextCursor = hasMore ? resultItems[resultItems.length - 1]._id.toString() : null;

    return {
      items: resultItems,
      nextCursor,
      hasMore,
      total,
    };
  }

  /**
   * Soft deletes a Content Item and its publications.
   */
  async deleteContentItem(
    userId: string,
    tenantContext: TenantContext,
    contentId: string
  ): Promise<void> {
    const filter: Record<string, unknown> = {
      _id: contentId,
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    };
    if (tenantContext.workspaceId) {
      filter.workspaceId = tenantContext.workspaceId;
    }

    const item = await ContentItemModel.findOne(filter);
    if (!item) {
      throw new NotFoundError('Content item not found');
    }

    item.deletedAt = new Date();
    item.status = 'deleted';
    item.updatedBy = userId;
    await item.save();

    // Soft delete child publications
    await PublicationModel.updateMany(
      { contentItemId: contentId, deletedAt: null },
      { $set: { deletedAt: new Date(), status: 'cancelled', updatedBy: userId } }
    );

    // Transactional Outbox Event
    await OutboxEventModel.create({
      eventType: EVENT_TYPES.CONTENT_ITEM.DELETED,
      payload: {
        contentItemId: item._id.toString(),
      },
      metadata: {
        eventId: uuidv4(),
        correlationId: tenantContext.requestId,
        causationId: null,
        source: 'voxera-api',
        organizationId: tenantContext.organizationId,
        workspaceId: item.workspaceId,
        userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });
  }

  /**
   * Returns all version snapshots for a Content Item.
   */
  async getContentVersions(tenantContext: TenantContext, contentId: string) {
    await this.getContentItem(tenantContext, contentId); // Verifies access

    return ContentVersionModel.find({
      contentItemId: contentId,
      organizationId: tenantContext.organizationId,
    })
      .sort({ version: -1 })
      .exec();
  }

  /**
   * Returns a specific version snapshot.
   */
  async getContentVersion(tenantContext: TenantContext, contentId: string, version: number) {
    await this.getContentItem(tenantContext, contentId); // Verifies access

    const ver = await ContentVersionModel.findOne({
      contentItemId: contentId,
      organizationId: tenantContext.organizationId,
      version,
    });

    if (!ver) {
      throw new NotFoundError(`Version ${version} not found for this content item`);
    }

    return ver;
  }

  /**
   * Restores a past version snapshot as a new incremented version.
   */
  async restoreContentVersion(
    userId: string,
    tenantContext: TenantContext,
    contentId: string,
    targetVersion: number,
    changeReason?: string
  ): Promise<IContentItemDocument> {
    const item = await this.getContentItem(tenantContext, contentId);
    const target = await this.getContentVersion(tenantContext, contentId, targetVersion);

    const nextVersion = item.currentVersion + 1;
    const snapshot = target.snapshot;

    item.title = snapshot.title;
    item.contentType = snapshot.contentType;
    item.campaignId = snapshot.campaignId;
    item.labels = snapshot.labels;
    item.tags = snapshot.tags;
    item.notes = snapshot.notes;
    item.metadata = snapshot.metadata;
    item.currentVersion = nextVersion;
    item.status = 'draft';
    item.updatedBy = userId;
    await item.save();

    // Create new version record for the restoration
    await ContentVersionModel.create({
      contentItemId: item._id.toString(),
      organizationId: tenantContext.organizationId,
      workspaceId: item.workspaceId,
      version: nextVersion,
      snapshot,
      changedBy: userId,
      changeReason: changeReason || `Restored from version ${targetVersion}`,
    });

    // Invalidate/supersede any pending approval requests
    await ApprovalRequestModel.updateMany(
      {
        contentItemId: item._id.toString(),
        status: 'pending',
      },
      {
        $set: { status: 'superseded', completedAt: new Date() },
      }
    );

    // Invalidate scheduled publications since content was restored to another version
    await PublicationModel.updateMany(
      {
        contentItemId: item._id.toString(),
        status: { $in: ['scheduled', 'approved', 'ready'] },
      },
      {
        $set: {
          status: 'draft',
          dispatchState: 'pending',
          scheduledAtUtc: null,
        },
      }
    );

    // Transactional Outbox Event
    await OutboxEventModel.create({
      eventType: EVENT_TYPES.CONTENT_ITEM.RESTORED,
      payload: {
        contentItemId: item._id.toString(),
        restoredFromVersion: targetVersion,
        newVersion: nextVersion,
      },
      metadata: {
        eventId: uuidv4(),
        correlationId: tenantContext.requestId,
        causationId: null,
        source: 'voxera-api',
        organizationId: tenantContext.organizationId,
        workspaceId: item.workspaceId,
        userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return item;
  }

  /**
   * Transitions Content Item status to IN_REVIEW.
   */
  async submitForReview(
    userId: string,
    tenantContext: TenantContext,
    contentId: string
  ): Promise<IContentItemDocument> {
    const item = await this.getContentItem(tenantContext, contentId);

    if (!isValidContentStatusTransition(item.status as ContentItemStatus, 'in_review')) {
      throw new ConflictError(
        `Cannot submit content for review from current status '${item.status}'`
      );
    }

    item.status = 'in_review';
    item.updatedBy = userId;
    await item.save();

    await OutboxEventModel.create({
      eventType: EVENT_TYPES.CONTENT_ITEM.UPDATED,
      payload: {
        contentItemId: item._id.toString(),
        status: 'in_review',
      },
      metadata: {
        eventId: uuidv4(),
        correlationId: tenantContext.requestId,
        causationId: null,
        source: 'voxera-api',
        organizationId: tenantContext.organizationId,
        workspaceId: item.workspaceId,
        userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return item;
  }

  /**
   * Archives a Content Item.
   */
  async archiveContentItem(
    userId: string,
    tenantContext: TenantContext,
    contentId: string
  ): Promise<IContentItemDocument> {
    const item = await this.getContentItem(tenantContext, contentId);

    if (!isValidContentStatusTransition(item.status as ContentItemStatus, 'archived')) {
      throw new ConflictError(`Cannot archive content from current status '${item.status}'`);
    }

    item.status = 'archived';
    item.updatedBy = userId;
    await item.save();

    await OutboxEventModel.create({
      eventType: EVENT_TYPES.CONTENT_ITEM.ARCHIVED,
      payload: {
        contentItemId: item._id.toString(),
      },
      metadata: {
        eventId: uuidv4(),
        correlationId: tenantContext.requestId,
        causationId: null,
        source: 'voxera-api',
        organizationId: tenantContext.organizationId,
        workspaceId: item.workspaceId,
        userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return item;
  }

  async addTeamNote(
    userId: string,
    name: string,
    tenantContext: TenantContext,
    contentId: string,
    text: string,
    mentionedUserId?: string
  ) {
    const item = await this.getContentItem(tenantContext, contentId);
    if (mentionedUserId && tenantContext.workspaceId) {
      const member = await WorkspaceMembershipModel.findOne({
        organizationId: tenantContext.organizationId,
        workspaceId: tenantContext.workspaceId,
        userId: mentionedUserId,
      });
      if (!member) throw new BadRequestError('That person is not in this workspace.');
    }
    const metadata = (item.metadata || {}) as Record<string, unknown>;
    const existing = Array.isArray(metadata.teamNotes) ? metadata.teamNotes : [];
    if (existing.length >= 50) {
      throw new BadRequestError('This post already has 50 notes.');
    }
    const note = {
      userId,
      name,
      text,
      mentionedUserId: mentionedUserId || null,
      createdAt: new Date().toISOString(),
    };
    item.metadata = { ...metadata, teamNotes: [...existing, note] };
    item.markModified('metadata');
    await item.save();
    if (mentionedUserId && mentionedUserId !== userId) {
      await notifyUser({
        organizationId: tenantContext.organizationId,
        userId: mentionedUserId,
        category: 'system',
        title: 'A note mentions you',
        message: text.slice(0, 180),
        deepLink: `/content/${contentId}`,
      });
    }
    return note;
  }
}

export const contentService = new ContentService();
