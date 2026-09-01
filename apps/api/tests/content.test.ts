import { ContentService } from '../src/modules/content/content.service';
import { ContentItemModel } from '../src/database/models/content-item.model';
import { ContentVersionModel } from '../src/database/models/content-version.model';
import { PublicationModel } from '../src/database/models/publication.model';
import { ApprovalRequestModel } from '../src/database/models/approval-request.model';
import { OutboxEventModel } from '../src/database/models/outbox-event.model';
import { ConflictError } from '../src/common/errors/conflict-error';
import { NotFoundError } from '../src/common/errors/not-found-error';
import type { TenantContext } from '@voxera/types';

describe('Content Domain & Versioning Service (Phase 5 Suite)', () => {
  let contentService: ContentService;

  const mockTenantContext: TenantContext = {
    userId: 'user-123',
    email: 'user@voxera.io',
    organizationId: 'org-test-1',
    workspaceId: 'ws-test-1',
    orgRole: 'admin',
    workspaceRole: 'manager',
    permissions: ['content:*'],
    requestId: 'req-test-123',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    contentService = new ContentService();

    jest.spyOn(OutboxEventModel, 'create').mockResolvedValue({} as any);
    jest.spyOn(ApprovalRequestModel, 'updateMany').mockResolvedValue({} as any);
    jest.spyOn(PublicationModel, 'updateMany').mockResolvedValue({} as any);
  });

  describe('Content Creation and Initial Versioning', () => {
    it('should create content item in draft status and provision version 1 snapshot', async () => {
      const mockCreatedItem = {
        _id: 'content-doc-1',
        organizationId: 'org-test-1',
        workspaceId: 'ws-test-1',
        title: 'Product Launch Q3',
        contentType: 'post',
        status: 'draft',
        currentVersion: 1,
        createdBy: 'user-123',
        updatedBy: 'user-123',
        labels: ['launch'],
        tags: ['product'],
        notes: 'Launch post',
        metadata: {},
      };

      jest.spyOn(ContentItemModel, 'create').mockResolvedValue(mockCreatedItem as any);
      jest.spyOn(ContentVersionModel, 'create').mockResolvedValue({} as any);

      const result = await contentService.createContentItem(
        'user-123',
        mockTenantContext,
        {
          title: 'Product Launch Q3',
          contentType: 'post',
          labels: ['launch'],
          tags: ['product'],
          notes: 'Launch post',
        }
      );

      expect(result._id).toBe('content-doc-1');
      expect(result.currentVersion).toBe(1);
      expect(ContentVersionModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          contentItemId: 'content-doc-1',
          version: 1,
          snapshot: expect.objectContaining({
            title: 'Product Launch Q3',
          }),
        })
      );
      expect(OutboxEventModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'content_item.created',
        })
      );
    });
  });

  describe('Sequential Versioning & Approval Invalidation', () => {
    it('should increment version and supersede active approval requests when modified', async () => {
      const existingItem = {
        _id: 'content-doc-1',
        organizationId: 'org-test-1',
        workspaceId: 'ws-test-1',
        title: 'Product Launch Q3',
        contentType: 'post',
        status: 'approved',
        currentVersion: 1,
        labels: [],
        tags: [],
        notes: null,
        metadata: {},
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(ContentItemModel, 'findOne').mockResolvedValue(existingItem as any);
      jest.spyOn(ContentVersionModel, 'create').mockResolvedValue({} as any);
      jest.spyOn(ApprovalRequestModel, 'updateMany').mockResolvedValue({} as any);

      const updated = await contentService.updateContentItem(
        'user-123',
        mockTenantContext,
        'content-doc-1',
        {
          title: 'Product Launch Q3 (Updated Headline)',
          changeReason: 'Updated headline after review',
        }
      );

      expect(existingItem.currentVersion).toBe(2);
      expect(existingItem.status).toBe('draft'); // Invalidated approval back to draft
      expect(ApprovalRequestModel.updateMany).toHaveBeenCalledWith(
        { contentItemId: 'content-doc-1', status: 'pending' },
        expect.objectContaining({ $set: expect.objectContaining({ status: 'superseded' }) })
      );
      expect(ContentVersionModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          version: 2,
          changeReason: 'Updated headline after review',
        })
      );
    });
  });

  describe('Version Restoration', () => {
    it('should restore past version as a new sequential version increment', async () => {
      const activeItem = {
        _id: 'content-doc-1',
        organizationId: 'org-test-1',
        workspaceId: 'ws-test-1',
        title: 'Bad Edit',
        contentType: 'post',
        currentVersion: 3,
        save: jest.fn().mockResolvedValue(true),
      };

      const pastVersionDoc = {
        version: 1,
        snapshot: {
          title: 'Original Good Title',
          contentType: 'post',
          labels: ['v1-label'],
          tags: [],
          notes: null,
          metadata: {},
        },
      };

      jest.spyOn(ContentItemModel, 'findOne').mockResolvedValue(activeItem as any);
      jest.spyOn(ContentVersionModel, 'findOne').mockResolvedValue(pastVersionDoc as any);
      jest.spyOn(ContentVersionModel, 'create').mockResolvedValue({} as any);
      jest.spyOn(ApprovalRequestModel, 'updateMany').mockResolvedValue({} as any);

      const restored = await contentService.restoreContentVersion(
        'user-123',
        mockTenantContext,
        'content-doc-1',
        1,
        'Reverting bad edit'
      );

      expect(activeItem.currentVersion).toBe(4);
      expect(activeItem.title).toBe('Original Good Title');
      expect(ContentVersionModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          version: 4,
          snapshot: pastVersionDoc.snapshot,
          changeReason: 'Reverting bad edit',
        })
      );
    });
  });

  describe('State Transitions', () => {
    it('should reject invalid status transition to in_review from deleted', async () => {
      const deletedItem = {
        _id: 'content-doc-1',
        organizationId: 'org-test-1',
        workspaceId: 'ws-test-1',
        status: 'deleted',
      };

      jest.spyOn(ContentItemModel, 'findOne').mockResolvedValue(deletedItem as any);

      await expect(
        contentService.submitForReview('user-123', mockTenantContext, 'content-doc-1')
      ).rejects.toThrow(ConflictError);
    });
  });
});
