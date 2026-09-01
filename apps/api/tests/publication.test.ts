import { PublicationService } from '../src/modules/publications/publication.service';
import { PublicationModel } from '../src/database/models/publication.model';
import { ContentItemModel } from '../src/database/models/content-item.model';
import { SocialProviderAccountModel } from '../src/database/models/social-provider-account.model';
import { SocialAccountConnectionModel } from '../src/database/models/social-account-connection.model';
import { MediaAssetModel } from '../src/database/models/media-asset.model';
import { OutboxEventModel } from '../src/database/models/outbox-event.model';
import { ForbiddenError } from '../src/common/errors/forbidden-error';
import { NotFoundError } from '../src/common/errors/not-found-error';
import type { TenantContext } from '@voxera/types';

describe('Publication Domain & Provider Validation (Phase 5 Suite)', () => {
  let publicationService: PublicationService;

  const mockTenantContext: TenantContext = {
    userId: 'user-123',
    email: 'user@voxera.io',
    organizationId: 'org-test-1',
    workspaceId: 'ws-test-1',
    orgRole: 'admin',
    workspaceRole: 'manager',
    permissions: ['publications:*'],
    requestId: 'req-pub-123',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    publicationService = new PublicationService();

    jest.spyOn(OutboxEventModel, 'create').mockResolvedValue({} as any);
  });

  describe('Publication Creation and Account Access Verification', () => {
    it('should reject publication if social account is not connected to active workspace', async () => {
      jest.spyOn(ContentItemModel, 'findOne').mockResolvedValue({
        _id: 'content-1',
        organizationId: 'org-test-1',
        workspaceId: 'ws-test-1',
      } as any);

      jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue({
        _id: 'acc-unconnected',
        organizationId: 'org-test-1',
        provider: 'x',
        providerAccountType: 'x_user',
      } as any);

      // Connection missing for this workspace
      jest.spyOn(SocialAccountConnectionModel, 'findOne').mockResolvedValue(null);

      await expect(
        publicationService.createPublication('user-123', mockTenantContext, 'content-1', {
          socialProviderAccountId: 'acc-unconnected',
          content: { text: 'Test tweet' },
        } as any)
      ).rejects.toThrow(ForbiddenError);
    });

    it('should create valid publication when provider capability rules are satisfied', async () => {
      jest.spyOn(ContentItemModel, 'findOne').mockResolvedValue({
        _id: 'content-1',
        organizationId: 'org-test-1',
        workspaceId: 'ws-test-1',
      } as any);

      jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue({
        _id: 'acc-x-1',
        organizationId: 'org-test-1',
        provider: 'x',
        providerAccountType: 'x_user',
        capabilities: {
          'content.publish': true,
          'content.text': true,
          'content.image': true,
          'content.thread': true,
          maxTextLength: 280,
          maxImages: 4,
          supportedMediaTypes: ['image/jpeg', 'image/png'],
        },
      } as any);

      jest.spyOn(SocialAccountConnectionModel, 'findOne').mockResolvedValue({
        status: 'active',
      } as any);

      const mockPub = {
        _id: 'pub-doc-1',
        organizationId: 'org-test-1',
        workspaceId: 'ws-test-1',
        contentItemId: 'content-1',
        provider: 'x',
        status: 'valid',
      };

      jest.spyOn(PublicationModel, 'create').mockResolvedValue(mockPub as any);

      const result = await publicationService.createPublication(
        'user-123',
        mockTenantContext,
        'content-1',
        {
          socialProviderAccountId: 'acc-x-1',
          content: { text: 'Valid X announcement post', hashtags: ['saas'] },
        } as any
      );

      expect(result._id).toBe('pub-doc-1');
      expect(PublicationModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'valid',
          validation: expect.objectContaining({
            isValid: true,
          }),
        })
      );
      expect(OutboxEventModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'publication.created',
        })
      );
    });
  });

  describe('Structured Preview Generation', () => {
    it('should return normalized preview model with account and media info', async () => {
      const mockPub = {
        _id: 'pub-1',
        organizationId: 'org-test-1',
        workspaceId: 'ws-test-1',
        socialProviderAccountId: 'acc-ig-1',
        provider: 'meta',
        content: { text: 'Check out our new look', hashtags: ['design'] },
        mediaAssetIds: ['media-1'],
        thread: [],
        providerOptions: {},
        validation: { warnings: [] },
      };

      jest.spyOn(PublicationModel, 'findOne').mockResolvedValue(mockPub as any);
      jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue({
        _id: 'acc-ig-1',
        displayName: 'Brand Instagram',
        username: 'brand_official',
        profilePictureUrl: 'http://cdn/avatar.png',
        providerAccountType: 'instagram_business',
      } as any);

      jest.spyOn(MediaAssetModel, 'find').mockResolvedValue([
        {
          _id: 'media-1',
          storageKey: 'org-1/ws-1/2026/08/media.jpg',
          mediaType: 'image',
          mimeType: 'image/jpeg',
          width: 1080,
          height: 1080,
        } as any,
      ]);

      const preview = await publicationService.previewPublication(mockTenantContext, 'pub-1');

      expect(preview.provider).toBe('meta');
      expect(preview.account.displayName).toBe('Brand Instagram');
      expect(preview.media[0].width).toBe(1080);
      expect(preview.content.text).toBe('Check out our new look');
    });
  });
});
