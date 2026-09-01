import { PublicationModel, IPublicationDocument } from '../../database/models/publication.model';
import { ContentItemModel } from '../../database/models/content-item.model';
import { SocialProviderAccountModel } from '../../database/models/social-provider-account.model';
import { SocialAccountConnectionModel } from '../../database/models/social-account-connection.model';
import { MediaAssetModel } from '../../database/models/media-asset.model';
import { LinkPreviewModel } from '../../database/models/link-preview.model';
import { OutboxEventModel } from '../../database/models/outbox-event.model';
import { NotFoundError } from '../../common/errors/not-found-error';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { ForbiddenError } from '../../common/errors/forbidden-error';
import { PublicationValidator, ValidationResult } from '@voxera/social';
import { EVENT_TYPES } from '@voxera/constants';
import type { TenantContext, PublicationPreviewModel, SocialProviderType } from '@voxera/types';
import type {
  CreatePublicationInput,
  UpdatePublicationInput,
  PublicationQueryInput,
} from '@voxera/validation';
import { storageService } from '../../common/services/storage.service';
import { v4 as uuidv4 } from 'uuid';

export class PublicationService {
  /**
   * Creates a provider-specific publication for a canonical Content Item.
   */
  async createPublication(
    userId: string,
    tenantContext: TenantContext,
    contentId: string,
    input: CreatePublicationInput
  ): Promise<IPublicationDocument> {
    if (!tenantContext.workspaceId) {
      throw new BadRequestError('Workspace context is required');
    }

    // 1. Verify content item exists and belongs to this workspace
    const contentItem = await ContentItemModel.findOne({
      _id: contentId,
      organizationId: tenantContext.organizationId,
      workspaceId: tenantContext.workspaceId,
      deletedAt: null,
    });

    if (!contentItem) {
      throw new NotFoundError('Content item not found');
    }

    // 2. Verify social account is active and connected to this workspace
    const socialAccount = await SocialProviderAccountModel.findOne({
      _id: input.socialProviderAccountId,
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    });

    if (!socialAccount) {
      throw new NotFoundError('Social provider account not found in this organization');
    }

    const connection = await SocialAccountConnectionModel.findOne({
      organizationId: tenantContext.organizationId,
      workspaceId: tenantContext.workspaceId,
      socialProviderAccountId: input.socialProviderAccountId,
      status: 'active',
    });

    if (!connection) {
      throw new ForbiddenError(
        'Social provider account is not connected to this active workspace'
      );
    }

    // 3. Load attached media assets for capability validation
    const mediaAssets = input.mediaAssetIds?.length
      ? await MediaAssetModel.find({
          _id: { $in: input.mediaAssetIds },
          organizationId: tenantContext.organizationId,
          workspaceId: tenantContext.workspaceId,
          deletedAt: null,
        })
      : [];

    // 4. Validate publication content against provider capabilities
    const validation = PublicationValidator.validate({
      provider: socialAccount.provider as any,
      accountType: socialAccount.providerAccountType,
      capabilities: socialAccount.capabilities as any,
      targetType: input.targetType,
      content: {
        text: input.content?.text || '',
        hashtags: input.content?.hashtags || [],
        linkUrl: input.content?.linkUrl,
      },
      mediaAssets: mediaAssets.map((m) => ({
        id: m._id.toString(),
        mediaType: m.mediaType,
        mimeType: m.mimeType,
        sizeBytes: m.sizeBytes,
        durationSeconds: m.durationSeconds,
        width: m.width,
        height: m.height,
      })),
      thread: input.thread || [],
      providerOptions: input.providerOptions || {},
    });

    const initialStatus = validation.valid ? 'valid' : 'invalid';

    // 5. Create Publication document
    const publication = await PublicationModel.create({
      organizationId: tenantContext.organizationId,
      workspaceId: tenantContext.workspaceId,
      contentItemId: contentId,
      socialProviderAccountId: input.socialProviderAccountId,
      provider: socialAccount.provider,
      targetType: input.targetType || 'post',
      status: initialStatus,
      content: input.content || { text: '', hashtags: [] },
      mediaAssetIds: input.mediaAssetIds || [],
      thread: input.thread || [],
      providerOptions: input.providerOptions || {},
      validation: {
        isValid: validation.valid,
        validatedAt: new Date(),
        errors: validation.errors,
        warnings: validation.warnings,
      },
      publicationMetadata: input.publicationMetadata || {},
      createdBy: userId,
      updatedBy: userId,
    });

    // Transactional Outbox Event
    await OutboxEventModel.create({
      eventType: EVENT_TYPES.PUBLICATION.CREATED,
      payload: {
        publicationId: publication._id.toString(),
        contentItemId: contentId,
        provider: publication.provider,
        status: publication.status,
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

    return publication;
  }

  /**
   * Updates an existing publication and re-evaluates capability validation.
   */
  async updatePublication(
    userId: string,
    tenantContext: TenantContext,
    publicationId: string,
    input: UpdatePublicationInput
  ): Promise<IPublicationDocument> {
    if (!tenantContext.workspaceId) {
      throw new BadRequestError('Workspace context is required');
    }

    const publication = await PublicationModel.findOne({
      _id: publicationId,
      organizationId: tenantContext.organizationId,
      workspaceId: tenantContext.workspaceId,
      deletedAt: null,
    });

    if (!publication) {
      throw new NotFoundError('Publication not found');
    }

    if (input.targetType !== undefined) publication.targetType = input.targetType as any;
    if (input.content !== undefined) {
      publication.content = {
        ...publication.content,
        ...input.content,
        hashtags: input.content.hashtags || publication.content?.hashtags || [],
      };
    }
    if (input.mediaAssetIds !== undefined) publication.mediaAssetIds = input.mediaAssetIds;
    if (input.thread !== undefined) publication.thread = input.thread as any;
    if (input.providerOptions !== undefined) {
      publication.providerOptions = { ...publication.providerOptions, ...input.providerOptions };
    }
    if (input.publicationMetadata !== undefined) {
      publication.publicationMetadata = {
        ...publication.publicationMetadata,
        ...input.publicationMetadata,
      };
    }

    // Re-validate
    const socialAccount = await SocialProviderAccountModel.findOne({
      _id: publication.socialProviderAccountId,
      organizationId: tenantContext.organizationId,
    });

    const mediaAssets = publication.mediaAssetIds?.length
      ? await MediaAssetModel.find({
          _id: { $in: publication.mediaAssetIds },
          organizationId: tenantContext.organizationId,
          workspaceId: tenantContext.workspaceId,
          deletedAt: null,
        })
      : [];

    const validation = PublicationValidator.validate({
      provider: publication.provider as any,
      accountType: socialAccount?.providerAccountType,
      capabilities: socialAccount?.capabilities as any,
      targetType: publication.targetType,
      content: {
        text: publication.content?.text || '',
        hashtags: publication.content?.hashtags || [],
        linkUrl: publication.content?.linkUrl,
      },
      mediaAssets: mediaAssets.map((m) => ({
        id: m._id.toString(),
        mediaType: m.mediaType,
        mimeType: m.mimeType,
        sizeBytes: m.sizeBytes,
        durationSeconds: m.durationSeconds,
        width: m.width,
        height: m.height,
      })),
      thread: publication.thread || [],
      providerOptions: publication.providerOptions || {},
    });

    publication.validation = {
      isValid: validation.valid,
      validatedAt: new Date(),
      errors: validation.errors,
      warnings: validation.warnings,
    };
    publication.status = validation.valid ? 'valid' : 'invalid';
    publication.updatedBy = userId;
    await publication.save();

    await OutboxEventModel.create({
      eventType: EVENT_TYPES.PUBLICATION.UPDATED,
      payload: {
        publicationId: publication._id.toString(),
        status: publication.status,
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

    return publication;
  }

  /**
   * Retrieves single publication by ID.
   */
  async getPublicationById(
    tenantContext: TenantContext,
    publicationId: string
  ): Promise<IPublicationDocument> {
    const filter: Record<string, unknown> = {
      _id: publicationId,
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    };
    if (tenantContext.workspaceId) {
      filter.workspaceId = tenantContext.workspaceId;
    }

    const publication = await PublicationModel.findOne(filter);
    if (!publication) {
      throw new NotFoundError('Publication not found');
    }
    return publication;
  }

  /**
   * Lists publications for content item or workspace.
   */
  async listPublications(
    tenantContext: TenantContext,
    query: PublicationQueryInput
  ): Promise<{ items: IPublicationDocument[]; nextCursor: string | null; hasMore: boolean; total: number }> {
    const filter: Record<string, unknown> = {
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    };

    if (tenantContext.workspaceId) filter.workspaceId = tenantContext.workspaceId;
    if (query.contentItemId) filter.contentItemId = query.contentItemId;
    if (query.socialProviderAccountId) filter.socialProviderAccountId = query.socialProviderAccountId;
    if (query.provider) filter.provider = query.provider;
    if (query.status) filter.status = query.status;

    const limit = query.limit || 25;
    const items = await PublicationModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .exec();

    const hasMore = items.length > limit;
    const resultItems = hasMore ? items.slice(0, limit) : items;
    const total = await PublicationModel.countDocuments(filter);
    const nextCursor = hasMore ? resultItems[resultItems.length - 1]._id.toString() : null;

    return {
      items: resultItems,
      nextCursor,
      hasMore,
      total,
    };
  }

  /**
   * Soft deletes a publication.
   */
  async deletePublication(
    userId: string,
    tenantContext: TenantContext,
    publicationId: string
  ): Promise<void> {
    const pub = await this.getPublicationById(tenantContext, publicationId);

    pub.deletedAt = new Date();
    pub.status = 'cancelled';
    pub.updatedBy = userId;
    await pub.save();

    await OutboxEventModel.create({
      eventType: EVENT_TYPES.PUBLICATION.DELETED,
      payload: {
        publicationId: pub._id.toString(),
      },
      metadata: {
        eventId: uuidv4(),
        correlationId: tenantContext.requestId,
        causationId: null,
        source: 'voxera-api',
        organizationId: tenantContext.organizationId,
        workspaceId: pub.workspaceId,
        userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });
  }

  /**
   * Runs capability validation for a publication.
   */
  async validatePublication(
    tenantContext: TenantContext,
    publicationId: string
  ): Promise<{ isValid: boolean; validation: ValidationResult }> {
    const publication = await this.getPublicationById(tenantContext, publicationId);

    const socialAccount = await SocialProviderAccountModel.findOne({
      _id: publication.socialProviderAccountId,
      organizationId: tenantContext.organizationId,
    });

    const mediaAssets = publication.mediaAssetIds?.length
      ? await MediaAssetModel.find({
          _id: { $in: publication.mediaAssetIds },
          organizationId: tenantContext.organizationId,
          workspaceId: publication.workspaceId,
          deletedAt: null,
        })
      : [];

    const validation = PublicationValidator.validate({
      provider: publication.provider as any,
      accountType: socialAccount?.providerAccountType,
      capabilities: socialAccount?.capabilities as any,
      targetType: publication.targetType,
      content: {
        text: publication.content?.text || '',
        hashtags: publication.content?.hashtags || [],
        linkUrl: publication.content?.linkUrl,
      },
      mediaAssets: mediaAssets.map((m) => ({
        id: m._id.toString(),
        mediaType: m.mediaType,
        mimeType: m.mimeType,
        sizeBytes: m.sizeBytes,
        durationSeconds: m.durationSeconds,
        width: m.width,
        height: m.height,
      })),
      thread: publication.thread || [],
      providerOptions: publication.providerOptions || {},
    });

    publication.validation = {
      isValid: validation.valid,
      validatedAt: new Date(),
      errors: validation.errors,
      warnings: validation.warnings,
    };
    publication.status = validation.valid ? 'valid' : 'invalid';
    await publication.save();

    await OutboxEventModel.create({
      eventType: validation.valid
        ? EVENT_TYPES.PUBLICATION.VALIDATED
        : EVENT_TYPES.PUBLICATION.VALIDATION_FAILED,
      payload: {
        publicationId: publication._id.toString(),
        isValid: validation.valid,
        errorsCount: validation.errors.length,
        warningsCount: validation.warnings.length,
      },
      metadata: {
        eventId: uuidv4(),
        correlationId: tenantContext.requestId,
        causationId: null,
        source: 'voxera-api',
        organizationId: tenantContext.organizationId,
        workspaceId: publication.workspaceId,
        userId: tenantContext.userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return { isValid: validation.valid, validation };
  }

  /**
   * Generates normalized structured preview data for future frontend display.
   */
  async previewPublication(
    tenantContext: TenantContext,
    publicationId: string
  ): Promise<PublicationPreviewModel> {
    const pub = await this.getPublicationById(tenantContext, publicationId);

    const socialAccount = await SocialProviderAccountModel.findOne({
      _id: pub.socialProviderAccountId,
      organizationId: tenantContext.organizationId,
    });

    if (!socialAccount) {
      throw new NotFoundError('Social account not found');
    }

    const mediaAssets = pub.mediaAssetIds?.length
      ? await MediaAssetModel.find({
          _id: { $in: pub.mediaAssetIds },
          organizationId: tenantContext.organizationId,
          workspaceId: pub.workspaceId,
          deletedAt: null,
        })
      : [];

    let linkPreview = null;
    if (pub.content?.linkPreviewId) {
      linkPreview = await LinkPreviewModel.findById(pub.content.linkPreviewId);
    }

    return {
      publicationId: pub._id.toString(),
      provider: pub.provider as SocialProviderType,
      account: {
        id: socialAccount._id.toString(),
        displayName: socialAccount.displayName,
        username: socialAccount.username,
        avatarUrl: socialAccount.profilePictureUrl,
        accountType: socialAccount.providerAccountType,
      },
      content: pub.content,
      media: mediaAssets.map((m) => ({
        id: m._id.toString(),
        url: storageService.getReadUrl(m.storageKey),
        mediaType: m.mediaType,
        mimeType: m.mimeType,
        width: m.width || undefined,
        height: m.height || undefined,
      })),
      thread: (pub.thread || []).map((t) => ({
        position: t.position,
        text: t.text,
        media: [],
        providerOptions: t.providerOptions,
      })),
      providerOptions: pub.providerOptions || {},
      linkPreview: linkPreview
        ? {
            _id: linkPreview._id.toString(),
            normalizedUrl: linkPreview.normalizedUrl,
            title: linkPreview.title,
            description: linkPreview.description,
            imageUrl: linkPreview.imageUrl,
            siteName: linkPreview.siteName,
            metadata: linkPreview.metadata,
            fetchedAt: linkPreview.fetchedAt,
            expiresAt: linkPreview.expiresAt,
            createdAt: linkPreview.createdAt,
            updatedAt: linkPreview.updatedAt,
          }
        : null,
      validationWarnings: pub.validation?.warnings || [],
    };
  }

  /**
   * Duplicates a publication for a different social account.
   */
  async duplicatePublication(
    userId: string,
    tenantContext: TenantContext,
    publicationId: string,
    targetSocialProviderAccountId: string
  ): Promise<IPublicationDocument> {
    const existing = await this.getPublicationById(tenantContext, publicationId);

    return this.createPublication(userId, tenantContext, existing.contentItemId, {
      socialProviderAccountId: targetSocialProviderAccountId,
      targetType: existing.targetType as any,
      content: existing.content,
      mediaAssetIds: existing.mediaAssetIds,
      thread: existing.thread as any,
      providerOptions: existing.providerOptions,
      publicationMetadata: existing.publicationMetadata,
    });
  }

  /**
   * Batch validation helper.
   */
  async bulkValidate(
    tenantContext: TenantContext,
    publicationIds: string[]
  ): Promise<Array<{ publicationId: string; isValid: boolean; errors: any[]; warnings: any[] }>> {
    const results = [];
    for (const id of publicationIds) {
      try {
        const val = await this.validatePublication(tenantContext, id);
        results.push({
          publicationId: id,
          isValid: val.isValid,
          errors: val.validation.errors,
          warnings: val.validation.warnings,
        });
      } catch (err: any) {
        results.push({
          publicationId: id,
          isValid: false,
          errors: [{ code: 'VALIDATION_ERROR', field: 'id', message: err.message }],
          warnings: [],
        });
      }
    }
    return results;
  }
}

export const publicationService = new PublicationService();
