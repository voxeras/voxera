import { MediaService } from '../src/modules/media/media.service';
import { MediaAssetModel } from '../src/database/models/media-asset.model';
import { MediaUploadSessionModel } from '../src/database/models/media-upload-session.model';
import { OutboxEventModel } from '../src/database/models/outbox-event.model';
import type { TenantContext } from '@voxera/types';

describe('Media Asset Management & Direct Uploads (Phase 5 Suite)', () => {
  let mediaService: MediaService;

  const mockTenantContext: TenantContext = {
    userId: 'user-123',
    email: 'user@voxera.io',
    organizationId: 'org-test-1',
    workspaceId: 'ws-test-1',
    orgRole: 'admin',
    workspaceRole: 'manager',
    permissions: ['media:*'],
    requestId: 'req-media-123',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mediaService = new MediaService();

    jest.spyOn(OutboxEventModel, 'create').mockResolvedValue({} as any);
  });

  describe('Upload Session Creation', () => {
    it('should generate hierarchical storageKey and presigned upload URL', async () => {
      jest.spyOn(MediaAssetModel, 'findOne').mockResolvedValue(null);

      const mockSession = {
        _id: 'session-1',
        storageKey: 'org-test-1/ws-test-1/2026/08/abcdef.jpg',
        presignedUploadUrl: 'http://localhost:9000/voxera-media/org-test-1/ws-test-1/2026/08/abcdef.jpg',
        status: 'pending',
      };

      jest.spyOn(MediaUploadSessionModel, 'create').mockResolvedValue(mockSession as any);

      const result = await mediaService.createUploadSession('user-123', mockTenantContext, {
        originalFilename: 'hero-banner.jpg',
        mimeType: 'image/jpeg',
        expectedSizeBytes: 204800,
      });

      expect(result._id).toBe('session-1');
      expect(result.status).toBe('pending');
      expect(MediaUploadSessionModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: 'org-test-1',
          workspaceId: 'ws-test-1',
          mimeType: 'image/jpeg',
        })
      );
      expect(OutboxEventModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'media.upload_started',
        })
      );
    });

    it('should return existing asset reference when duplicate checksum exists', async () => {
      const existingAsset = {
        _id: 'existing-asset-1',
        storageKey: 'org-test-1/ws-test-1/2026/08/existing.png',
      };

      jest.spyOn(MediaAssetModel, 'findOne').mockResolvedValue(existingAsset as any);

      const mockSession = {
        _id: 'session-dup',
        status: 'completed',
        mediaAssetId: 'existing-asset-1',
      };
      jest.spyOn(MediaUploadSessionModel, 'create').mockResolvedValue(mockSession as any);

      const result = await mediaService.createUploadSession('user-123', mockTenantContext, {
        originalFilename: 'hero-banner.png',
        mimeType: 'image/png',
        expectedSizeBytes: 102400,
        checksum: 'sha256-already-uploaded-file',
      });

      expect(result.status).toBe('completed');
      expect(result.mediaAssetId).toBe('existing-asset-1');
    });
  });

  describe('Upload Session Completion & Idempotency', () => {
    it('should provision MediaAsset document and trigger media.upload_completed outbox event', async () => {
      const pendingSession = {
        _id: 'session-1',
        organizationId: 'org-test-1',
        workspaceId: 'ws-test-1',
        storageKey: 'org-test-1/ws-test-1/2026/08/file.mp4',
        originalFilename: 'demo.mp4',
        mimeType: 'video/mp4',
        expectedSizeBytes: 5000000,
        status: 'pending',
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(MediaUploadSessionModel, 'findOne').mockResolvedValue(pendingSession as any);

      const createdAsset = {
        _id: 'media-asset-1',
        mediaType: 'video',
        storageKey: pendingSession.storageKey,
        mimeType: 'video/mp4',
        sizeBytes: 5000000,
      };

      jest.spyOn(MediaAssetModel, 'create').mockResolvedValue(createdAsset as any);

      const asset = await mediaService.completeUploadSession(
        'user-123',
        mockTenantContext,
        'session-1',
        {
          checksum: 'sha256-hash-value',
        }
      );

      expect(asset._id).toBe('media-asset-1');
      expect(asset.mediaType).toBe('video');
      expect(pendingSession.status).toBe('completed');
      expect(OutboxEventModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'media.upload_completed',
        })
      );
    });
  });
});
