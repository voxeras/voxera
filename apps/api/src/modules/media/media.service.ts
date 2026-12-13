import mongoose from 'mongoose';
import { MediaAssetModel, IMediaAssetDocument } from '@voxera/db/models/media-asset.model';
import {
  MediaUploadSessionModel,
  IMediaUploadSessionDocument,
} from '@voxera/db/models/media-upload-session.model';
import { OutboxEventModel } from '@voxera/db/models/outbox-event.model';
import { NotFoundError } from '../../common/errors/not-found-error';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { ConflictError } from '../../common/errors/conflict-error';
import { EVENT_TYPES } from '@voxera/constants';
import type { TenantContext } from '@voxera/types';
import type {
  CreateUploadSessionInput,
  CompleteUploadSessionInput,
  MediaQueryInput,
} from '@voxera/validation';
import { storageService } from '../../common/services/storage.service';
import { entitlementService } from '../billing/entitlement.service';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

export class MediaService {
  /**
   * Creates a presigned direct upload session for S3 / MinIO.
   */
  async createUploadSession(
    userId: string,
    tenantContext: TenantContext,
    input: CreateUploadSessionInput
  ): Promise<IMediaUploadSessionDocument> {
    if (!tenantContext.workspaceId) {
      throw new BadRequestError('Workspace context is required');
    }

    // Check duplicate checksum if provided
    if (input.checksum) {
      const existing = await MediaAssetModel.findOne({
        organizationId: tenantContext.organizationId,
        workspaceId: tenantContext.workspaceId,
        checksum: input.checksum,
        deletedAt: null,
      });

      if (existing) {
        // Return completed session reference to existing asset
        const session = await MediaUploadSessionModel.create({
          organizationId: tenantContext.organizationId,
          workspaceId: tenantContext.workspaceId,
          userId,
          storageKey: existing.storageKey,
          originalFilename: input.originalFilename,
          mimeType: input.mimeType,
          expectedSizeBytes: input.expectedSizeBytes,
          checksum: input.checksum,
          status: 'completed',
          presignedUploadUrl: storageService.getReadUrl(existing.storageKey),
          uploadHeaders: {},
          expiresAt: new Date(Date.now() + 86400 * 1000),
          completedAt: new Date(),
          mediaAssetId: existing._id.toString(),
        });
        return session;
      }
    }

    const storageKey = storageService.generateStorageKey(
      tenantContext.organizationId,
      tenantContext.workspaceId,
      input.originalFilename
    );

    const presigned = await storageService.generatePresignedUploadUrl(
      storageKey,
      input.mimeType,
      900 // 15 minutes
    );

    const session = await MediaUploadSessionModel.create({
      organizationId: tenantContext.organizationId,
      workspaceId: tenantContext.workspaceId,
      userId,
      storageKey,
      originalFilename: input.originalFilename,
      mimeType: input.mimeType,
      expectedSizeBytes: input.expectedSizeBytes,
      checksum: input.checksum || null,
      status: 'pending',
      presignedUploadUrl: presigned.uploadUrl,
      uploadHeaders: presigned.headers,
      expiresAt: presigned.expiresAt,
    });

    await OutboxEventModel.create({
      eventType: EVENT_TYPES.MEDIA.UPLOAD_STARTED,
      payload: {
        sessionId: session._id.toString(),
        storageKey,
        mimeType: input.mimeType,
        expectedSizeBytes: input.expectedSizeBytes,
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

    return session;
  }

  /**
   * Retrieves an upload session.
   */
  async getUploadSession(
    tenantContext: TenantContext,
    sessionId: string
  ): Promise<IMediaUploadSessionDocument> {
    if (!sessionId || sessionId === 'undefined' || sessionId === 'null') {
      throw new BadRequestError('Valid upload session ID is required');
    }

    let session: IMediaUploadSessionDocument | null = null;

    if (mongoose.isValidObjectId(sessionId)) {
      session = await MediaUploadSessionModel.findOne({
        _id: sessionId,
        organizationId: tenantContext.organizationId,
        ...(tenantContext.workspaceId ? { workspaceId: tenantContext.workspaceId } : {}),
      });

      if (!session) {
        session = await MediaUploadSessionModel.findOne({
          _id: sessionId,
          organizationId: tenantContext.organizationId,
        });
      }
    }

    if (!session) {
      session = await MediaUploadSessionModel.findOne({
        storageKey: sessionId,
        organizationId: tenantContext.organizationId,
      });
    }

    if (!session) {
      throw new NotFoundError('Upload session not found');
    }

    return session;
  }

  /**
   * Completes an upload session and provisions the canonical MediaAsset document.
   */
  async completeUploadSession(
    userId: string,
    tenantContext: TenantContext,
    sessionId: string,
    input: CompleteUploadSessionInput
  ): Promise<IMediaAssetDocument> {
    const session = await this.getUploadSession(tenantContext, sessionId);

    // Idempotency: If already completed, return existing media asset
    if (session.status === 'completed' && session.mediaAssetId) {
      const existing = await MediaAssetModel.findById(session.mediaAssetId);
      if (existing) return existing;
    }

    if (session.status === 'expired' || session.status === 'aborted') {
      throw new ConflictError(`Cannot complete ${session.status} upload session`);
    }

    const mediaType = storageService.getMediaTypeFromMime(session.mimeType);
    const checksum = input.checksum || session.checksum || uuidv4();
    const sizeBytes = input.actualSizeBytes || session.expectedSizeBytes;

    await entitlementService.assertStorage(tenantContext.organizationId, sizeBytes);

    const mediaAsset = await MediaAssetModel.create({
      organizationId: tenantContext.organizationId,
      workspaceId: tenantContext.workspaceId || session.workspaceId,
      storageProvider: 's3',
      storageKey: session.storageKey,
      originalFilename: session.originalFilename,
      mimeType: session.mimeType,
      mediaType,
      sizeBytes,
      checksum,
      width: input.width || null,
      height: input.height || null,
      durationSeconds: input.durationSeconds || null,
      metadata: {},
      processingStatus: 'uploaded',
      createdBy: userId,
    });

    session.status = 'completed';
    session.completedAt = new Date();
    session.mediaAssetId = mediaAsset._id.toString();
    await session.save();
    await entitlementService.addStorage(tenantContext.organizationId, sizeBytes);

    // Transactional Outbox Event to trigger background worker processing
    await OutboxEventModel.create({
      eventType: EVENT_TYPES.MEDIA.UPLOAD_COMPLETED,
      payload: {
        mediaAssetId: mediaAsset._id.toString(),
        storageKey: mediaAsset.storageKey,
        mimeType: mediaAsset.mimeType,
        mediaType: mediaAsset.mediaType,
        sizeBytes: mediaAsset.sizeBytes,
      },
      metadata: {
        eventId: uuidv4(),
        correlationId: tenantContext.requestId,
        causationId: null,
        source: 'voxera-api',
        organizationId: tenantContext.organizationId,
        workspaceId: tenantContext.workspaceId || session.workspaceId,
        userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return mediaAsset;
  }

  /**
   * Retrieves single media asset by ID.
   */
  async getMediaAsset(
    tenantContext: TenantContext,
    mediaId: string
  ): Promise<IMediaAssetDocument & { url: string }> {
    const filter: Record<string, unknown> = {
      _id: mediaId,
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    };
    if (tenantContext.workspaceId) filter.workspaceId = tenantContext.workspaceId;

    const asset = await MediaAssetModel.findOne(filter);
    if (!asset) {
      throw new NotFoundError('Media asset not found');
    }

    const doc = asset.toObject() as any;
    doc.url = storageService.getReadUrl(asset.storageKey);
    return doc;
  }

  async updateAltText(tenantContext: TenantContext, mediaId: string, altText: string) {
    const filter: Record<string, unknown> = {
      _id: mediaId,
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    };
    if (tenantContext.workspaceId) filter.workspaceId = tenantContext.workspaceId;
    const asset = await MediaAssetModel.findOne(filter);
    if (!asset) throw new NotFoundError('Media asset not found');
    if (asset.mediaType !== 'image') {
      throw new BadRequestError('A description can be saved on an image.');
    }
    const metadata = (asset.metadata || {}) as Record<string, unknown>;
    asset.metadata = { ...metadata, altText };
    asset.markModified('metadata');
    await asset.save();
    const doc = asset.toObject() as any;
    doc.url = storageService.getReadUrl(asset.storageKey);
    return doc;
  }

  /**
   * Lists media assets with filters and cursor pagination.
   */
  async listMediaAssets(
    tenantContext: TenantContext,
    query: MediaQueryInput
  ): Promise<{ items: any[]; nextCursor: string | null; hasMore: boolean; total: number }> {
    const filter: Record<string, unknown> = {
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    };

    if (tenantContext.workspaceId) filter.workspaceId = tenantContext.workspaceId;
    if (query.mediaType) filter.mediaType = query.mediaType;
    if (query.processingStatus) filter.processingStatus = query.processingStatus;
    if (query.search) {
      filter.originalFilename = { $regex: query.search, $options: 'i' };
    }

    const limit = query.limit || 25;
    const items = await MediaAssetModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .exec();

    const hasMore = items.length > limit;
    const resultItems = hasMore ? items.slice(0, limit) : items;
    const total = await MediaAssetModel.countDocuments(filter);
    const nextCursor = hasMore ? resultItems[resultItems.length - 1]._id.toString() : null;

    const formattedItems = resultItems.map((item) => {
      const doc = item.toObject() as any;
      doc.url = storageService.getReadUrl(item.storageKey);
      return doc;
    });

    return {
      items: formattedItems,
      nextCursor,
      hasMore,
      total,
    };
  }

  /**
   * Soft deletes a media asset.
   */
  async deleteMediaAsset(
    userId: string,
    tenantContext: TenantContext,
    mediaId: string
  ): Promise<void> {
    const filter: Record<string, unknown> = {
      _id: mediaId,
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    };
    if (tenantContext.workspaceId) filter.workspaceId = tenantContext.workspaceId;

    const asset = await MediaAssetModel.findOne(filter);
    if (!asset) {
      throw new NotFoundError('Media asset not found');
    }

    asset.deletedAt = new Date();
    asset.processingStatus = 'deleted';
    await asset.save();
    await entitlementService.releaseStorage(tenantContext.organizationId, asset.sizeBytes || 0);

    await OutboxEventModel.create({
      eventType: EVENT_TYPES.MEDIA.DELETED,
      payload: {
        mediaAssetId: asset._id.toString(),
      },
      metadata: {
        eventId: uuidv4(),
        correlationId: tenantContext.requestId,
        causationId: null,
        source: 'voxera-api',
        organizationId: tenantContext.organizationId,
        workspaceId: asset.workspaceId,
        userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });
  }

  async createAssetFromBuffer(
    userId: string,
    tenantContext: TenantContext,
    input: { filename: string; mimeType: string; body: Buffer }
  ): Promise<IMediaAssetDocument> {
    if (!tenantContext.workspaceId) throw new BadRequestError('Workspace context is required');
    if (!storageService.isConfigured()) throw new BadRequestError('File storage is not configured.');
    await entitlementService.assertStorage(tenantContext.organizationId, input.body.length);
    const storageKey = storageService.generateStorageKey(
      tenantContext.organizationId,
      tenantContext.workspaceId,
      input.filename
    );
    await storageService.uploadObject(storageKey, input.body, input.mimeType);
    const checksum = crypto.createHash('sha256').update(input.body).digest('hex');
    return MediaAssetModel.create({
      organizationId: tenantContext.organizationId,
      workspaceId: tenantContext.workspaceId,
      storageProvider: 's3',
      storageKey,
      originalFilename: input.filename,
      mimeType: input.mimeType,
      mediaType: storageService.getMediaTypeFromMime(input.mimeType),
      sizeBytes: input.body.length,
      checksum,
      processingStatus: 'ready',
      createdBy: userId,
    });
  }
}

export const mediaService = new MediaService();
