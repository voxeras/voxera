import { PublicationModel } from '@voxera/db/models/publication.model';
import { PublicationAttemptModel } from '@voxera/db/models/publication-attempt.model';
import { ContentItemModel } from '@voxera/db/models/content-item.model';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { SocialAccountConnectionModel } from '@voxera/db/models/social-account-connection.model';
import { SocialProviderCredentialModel } from '@voxera/db/models/social-provider-credential.model';
import { MediaAssetModel } from '@voxera/db/models/media-asset.model';
import { OutboxEventModel } from '@voxera/db/models/outbox-event.model';
import { PublicationStatusHistoryModel } from '@voxera/db/models/publication-status-history.model';
import { publishingService } from '../src/modules/publishing/publishing.service';
import { createEncryptionService } from '@voxera/utils';
import { config } from '../src/config';
import { ConflictError } from '../src/common/errors/conflict-error';
import { providerRegistry } from '@voxera/social';

// Publishing fires automation events onto a queue; keep this suite off Redis.
jest.mock('../src/modules/automations/automation-runner', () => ({ enqueueAutomations: jest.fn().mockResolvedValue(undefined) }));

describe('PublishingService (Phase 6 Suite)', () => {
  const encService = createEncryptionService({
    keys: JSON.parse(config.encryptionKeys || '{"1":"0000000000000000000000000000000000000000000000000000000000000000"}'),
    activeKeyVersion: 1,
  });

  const mockSocialAccount: any = {
    _id: 'acc-1',
    organizationId: 'org-test-1',
    provider: 'x',
    providerAccountId: 'x-acc-12345',
    providerAccountType: 'x_user',
    username: 'voxera_test',
    displayName: 'Voxera Test Account',
    status: 'active',
    capabilities: {
      'content.publish': true,
      'content.text': true,
      maxTextLength: 280,
      maxImages: 4,
      supportedMediaTypes: ['image/jpeg', 'image/png'],
    },
  };

  const mockCredentials: any = {
    _id: 'cred-1',
    organizationId: 'org-test-1',
    socialProviderAccountId: 'acc-1',
    credentialType: 'oauth2_user_token',
    encryptedValue: encService.encrypt('mock-x-access-token'),
    tokenMetadata: {
      encryptedRefreshToken: encService.encrypt('mock-x-refresh-token'),
    },
    scopes: ['tweet.read', 'tweet.write'],
    expiresAt: new Date(Date.now() + 3600000),
    status: 'active',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(OutboxEventModel, 'create').mockResolvedValue({} as any);
    jest.spyOn(PublicationStatusHistoryModel, 'create').mockResolvedValue({} as any);
  });

  it('should successfully execute immediate publication and record attempt & history', async () => {
    const mockPub: any = {
      _id: 'pub-exec-1',
      organizationId: 'org-test-1',
      workspaceId: 'ws-test-1',
      contentItemId: 'content-1',
      socialProviderAccountId: 'acc-1',
      provider: 'x',
      status: 'ready',
      scheduledContentVersion: null,
      content: { text: 'Launching Voxera AI social platform today!' },
      mediaAssetIds: [],
      thread: [],
      providerOptions: {},
      retryCount: 0,
      maxRetries: 3,
      save: jest.fn().mockResolvedValue(true),
    };

    const mockContent: any = {
      _id: 'content-1',
      currentVersion: 1,
    };

    const mockAttempt: any = {
      _id: 'attempt-1',
      organizationId: 'org-test-1',
      workspaceId: 'ws-test-1',
      publicationId: 'pub-exec-1',
      status: 'processing',
      idempotencyKey: 'pub_pub-exec-1_v1_att1',
      save: jest.fn().mockResolvedValue(true),
    };

    jest.spyOn(PublicationModel, 'findById').mockResolvedValue(mockPub);
    jest.spyOn(ContentItemModel, 'findById').mockResolvedValue(mockContent);
    jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue(mockSocialAccount);
    jest.spyOn(SocialAccountConnectionModel, 'findOne').mockResolvedValue({ status: 'active' } as any);
    jest.spyOn(SocialProviderCredentialModel, 'findOne').mockResolvedValue(mockCredentials);
    jest.spyOn(PublicationAttemptModel, 'findOne').mockResolvedValue(null);
    jest.spyOn(PublicationAttemptModel, 'create').mockResolvedValue(mockAttempt);

    // Never call the real X API from a unit test.
    const xAdapter = providerRegistry.get('x' as any);
    const publishSpy = jest.spyOn(xAdapter, 'publish').mockResolvedValue({
      success: true,
      providerPublicationId: 'tweet-123',
      providerPublicationUrl: 'https://x.com/acme/status/tweet-123',
    });

    const result = await publishingService.executePublish('pub-exec-1', {
      actorId: 'user-1',
      correlationId: 'test-exec-1',
    });

    expect(publishSpy).toHaveBeenCalledWith(
      expect.objectContaining({ content: expect.objectContaining({ text: 'Launching Voxera AI social platform today!' }) })
    );
    expect(mockPub.providerPublicationId).toBe('tweet-123');

    expect(result.success).toBe(true);
    expect(result.publication.status).toBe('published');
    expect(mockAttempt.status).toBe('published');
    expect(mockPub.save).toHaveBeenCalled();
    expect(mockAttempt.save).toHaveBeenCalled();
  });

  it('should detect content version drift and block publication with ConflictError', async () => {
    const mockPub: any = {
      _id: 'pub-drift-1',
      organizationId: 'org-test-1',
      workspaceId: 'ws-test-1',
      contentItemId: 'content-1',
      status: 'scheduled',
      scheduledContentVersion: 1, // Scheduled for v1
      save: jest.fn().mockResolvedValue(true),
    };

    const mockContent: any = {
      _id: 'content-1',
      currentVersion: 2, // Content drifted to v2!
    };

    jest.spyOn(PublicationModel, 'findById').mockResolvedValue(mockPub);
    jest.spyOn(ContentItemModel, 'findById').mockResolvedValue(mockContent);

    await expect(
      publishingService.executePublish('pub-drift-1', {
        correlationId: 'drift-test',
      })
    ).rejects.toThrow(ConflictError);

    expect(mockPub.status).toBe('ready');
  });

  it('should reject publish if media asset is unready', async () => {
    const mockPub: any = {
      _id: 'pub-media-1',
      organizationId: 'org-test-1',
      workspaceId: 'ws-test-1',
      contentItemId: 'content-1',
      socialProviderAccountId: 'acc-1',
      provider: 'x',
      status: 'ready',
      scheduledContentVersion: null,
      mediaAssetIds: ['media-unready-1'],
      save: jest.fn().mockResolvedValue(true),
    };

    const mockContent: any = { _id: 'content-1', currentVersion: 1 };
    const mockUnreadyMedia: any = {
      _id: 'media-unready-1',
      originalFilename: 'heavy_video.mp4',
      processingStatus: 'processing', // Not ready!
    };

    jest.spyOn(PublicationModel, 'findById').mockResolvedValue(mockPub);
    jest.spyOn(ContentItemModel, 'findById').mockResolvedValue(mockContent);
    jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue(mockSocialAccount);
    jest.spyOn(SocialAccountConnectionModel, 'findOne').mockResolvedValue({ status: 'active' } as any);
    jest.spyOn(MediaAssetModel, 'find').mockResolvedValue([mockUnreadyMedia]);

    await expect(
      publishingService.executePublish('pub-media-1')
    ).rejects.toThrow(ConflictError);
  });

  it('should enforce idempotency and return existing attempt on duplicate execution', async () => {
    const mockPub: any = {
      _id: 'pub-idem-1',
      organizationId: 'org-test-1',
      workspaceId: 'ws-test-1',
      contentItemId: 'content-1',
      socialProviderAccountId: 'acc-1',
      provider: 'x',
      status: 'ready',
      scheduledContentVersion: null,
      mediaAssetIds: [],
      save: jest.fn().mockResolvedValue(true),
    };

    const mockContent: any = { _id: 'content-1', currentVersion: 1 };
    const existingSuccessfulAttempt: any = {
      _id: 'att-existing-1',
      idempotencyKey: 'pub_pub-idem-1_v1_att1',
      status: 'published',
    };

    jest.spyOn(PublicationModel, 'findById').mockResolvedValue(mockPub);
    jest.spyOn(ContentItemModel, 'findById').mockResolvedValue(mockContent);
    jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue(mockSocialAccount);
    jest.spyOn(SocialAccountConnectionModel, 'findOne').mockResolvedValue({ status: 'active' } as any);
    jest.spyOn(SocialProviderCredentialModel, 'findOne').mockResolvedValue(mockCredentials);
    jest.spyOn(PublicationAttemptModel, 'findOne').mockResolvedValue(existingSuccessfulAttempt);

    const result = await publishingService.executePublish('pub-idem-1');

    expect(result.success).toBe(true);
    expect(result.attempt._id).toBe('att-existing-1');
  });

  it('should safely reconcile publication attempt when provider outcome was unknown', async () => {
    const mockPub: any = {
      _id: 'pub-recon-1',
      socialProviderAccountId: 'acc-1',
      provider: 'x',
      status: 'publishing',
      save: jest.fn().mockResolvedValue(true),
    };

    const mockAttempt: any = {
      _id: 'att-recon-1',
      idempotencyKey: 'idem-recon-key',
      providerPublicationId: 'x_tweet_reconciled_123',
      status: 'unknown',
      save: jest.fn().mockResolvedValue(true),
    };

    jest.spyOn(PublicationModel, 'findById').mockResolvedValue(mockPub);
    jest.spyOn(PublicationAttemptModel, 'findById').mockResolvedValue(mockAttempt);
    jest.spyOn(SocialProviderAccountModel, 'findById').mockResolvedValue(mockSocialAccount);
    jest.spyOn(SocialProviderCredentialModel, 'findOne').mockResolvedValue(mockCredentials);

    const recon = await publishingService.reconcilePublicationAttempt(
      'pub-recon-1',
      'att-recon-1'
    );

    expect(recon.reconciled).toBe(true);
    expect(recon.status).toBe('published');
    expect(mockPub.status).toBe('published');
  });
});
