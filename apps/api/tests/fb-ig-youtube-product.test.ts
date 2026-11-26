import { InboxIngestService } from '../src/modules/inbox/inbox-ingest.service';
import { InsightsService } from '../src/modules/analytics/insights.service';
import { SocialConversationModel } from '../src/database/models/social-conversation.model';
import { SocialMessageModel } from '../src/database/models/social-message.model';
import { SocialProviderAccountModel } from '../src/database/models/social-provider-account.model';
import { SocialAccountConnectionModel } from '../src/database/models/social-account-connection.model';
import { PublicationModel } from '../src/database/models/publication.model';
import { providerRegistry } from '../src/modules/social/provider-registry.service';
import { loadDecryptedCredentials } from '../src/modules/social/social-credentials.helper';
import { NotFoundError } from '../src/common/errors/not-found-error';
import type { TenantContext } from '@voxera/types';

// Ingestion fans out to these side effects; they have their own tests.
jest.mock('../src/modules/integrations/publish-notifier', () => ({ notifyInboxComment: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../src/modules/notifications/workspace-notify', () => ({ notifyWorkspaceMembers: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../src/modules/automations/automation-runner', () => ({ enqueueAutomations: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../src/modules/listening/listening.service', () => ({
  ...jest.requireActual('../src/modules/listening/listening.service'),
  recordListeningMatches: jest.fn().mockResolvedValue(undefined),
  applyCommentSentiment: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../src/modules/inbox/inbox.service', () => ({
  ...jest.requireActual('../src/modules/inbox/inbox.service'),
  upsertInboxContact: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../src/modules/social/social-credentials.helper', () => ({
  loadDecryptedCredentials: jest.fn(),
}));

const tenant: TenantContext = {
  userId: 'user-1',
  email: 'owner@voxera.test',
  organizationId: 'org-1',
  workspaceId: 'ws-1',
  orgRole: 'owner',
  workspaceRole: 'manager',
  permissions: ['analytics:read'],
  requestId: 'req-1',
};

function mockConnectedAccount(overrides: Record<string, unknown> = {}) {
  return {
    _id: { toString: () => 'acc-1' },
    organizationId: 'org-1',
    provider: 'facebook',
    providerAccountId: 'page-1',
    providerAccountType: 'facebook_page',
    username: 'brand',
    displayName: 'Brand Page',
    ...overrides,
  };
}

describe('Product test cases: Facebook, Instagram, YouTube', () => {
  let inbox: InboxIngestService;
  let insights: InsightsService;

  beforeEach(() => {
    jest.clearAllMocks();
    inbox = new InboxIngestService();
    insights = new InsightsService();
  });

  describe('TC-INBOX-01 Facebook Page message → conversation', () => {
    it('ignores Messenger echo events from the Page itself', async () => {
      const result = await inbox.ingestNormalizedEvent({
        provider: 'facebook',
        providerEventId: 'echo-1',
        providerAccountId: 'page-1',
        eventType: 'facebook.messaging',
        timestamp: new Date(),
        payload: {
          sender: { id: 'page-1' },
          recipient: { id: 'psid-9' },
          message: { mid: 'm-echo', text: 'Thanks', is_echo: true },
        },
      });
      expect(result.ingested).toBe(false);
      expect(result.reason).toBe('not_an_inbox_event');
    });

    it('creates an open conversation when a customer DMs the Page', async () => {
      jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue(mockConnectedAccount() as any);
      jest.spyOn(SocialAccountConnectionModel, 'findOne').mockResolvedValue({
        workspaceId: 'ws-1',
        status: 'active',
      } as any);
      jest.spyOn(SocialMessageModel, 'findOne').mockResolvedValue(null as any);
      jest.spyOn(SocialConversationModel, 'findOneAndUpdate').mockResolvedValue({
        _id: { toString: () => 'conv-1' },
      } as any);
      jest.spyOn(SocialMessageModel, 'create').mockResolvedValue({} as any);

      const result = await inbox.ingestNormalizedEvent({
        provider: 'facebook',
        providerEventId: 'msg-1',
        providerAccountId: 'page-1',
        eventType: 'facebook.messaging',
        timestamp: new Date(),
        payload: {
          sender: { id: 'psid-9', name: 'Jordan' },
          recipient: { id: 'page-1' },
          message: { mid: 'm-1', text: 'Can I get the link?' },
        },
      });

      expect(result.ingested).toBe(true);
      expect(result.conversationId).toBe('conv-1');
      expect(SocialConversationModel.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: 'org-1',
          provider: 'facebook',
          providerConversationId: 'psid-9',
        }),
        expect.objectContaining({
          $set: expect.objectContaining({
            lastMessageText: 'Can I get the link?',
            status: 'open',
          }),
        }),
        expect.any(Object)
      );
    });
  });

  describe('TC-INBOX-02 Instagram comment → conversation', () => {
    it('maps Instagram comment webhooks into comment threads', async () => {
      jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue(
        mockConnectedAccount({
          provider: 'instagram',
          providerAccountId: 'ig-1',
          providerAccountType: 'instagram_business',
        }) as any
      );
      jest.spyOn(SocialAccountConnectionModel, 'findOne').mockResolvedValue({
        workspaceId: 'ws-1',
        status: 'active',
      } as any);
      jest.spyOn(SocialMessageModel, 'findOne').mockResolvedValue(null as any);
      jest.spyOn(SocialConversationModel, 'findOneAndUpdate').mockResolvedValue({
        _id: { toString: () => 'conv-ig' },
      } as any);
      jest.spyOn(SocialMessageModel, 'create').mockResolvedValue({} as any);

      const result = await inbox.ingestNormalizedEvent({
        provider: 'instagram',
        providerEventId: 'c-1',
        providerAccountId: 'ig-1',
        eventType: 'instagram.comments',
        timestamp: new Date(),
        payload: {
          field: 'comments',
          id: 'c-1',
          text: 'Love this reel',
          from: { id: 'u-22', username: 'sam' },
          media: { id: 'media-9' },
        },
      });

      expect(result.ingested).toBe(true);
      expect(SocialConversationModel.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ providerConversationId: 'comment:c-1' }),
        expect.any(Object),
        expect.any(Object)
      );
    });

    it('does not treat a Page feed post add as an inbox message', async () => {
      const result = await inbox.ingestNormalizedEvent({
        provider: 'facebook',
        providerEventId: 'post-1',
        providerAccountId: 'page-1',
        eventType: 'facebook.feed',
        timestamp: new Date(),
        payload: { field: 'feed', item: 'post', verb: 'add', post_id: 'page-1_1' },
      });
      expect(result.ingested).toBe(false);
      expect(result.reason).toBe('not_an_inbox_event');
    });
  });

  describe('TC-INBOX-03 YouTube comments poll → inbox', () => {
    it('ingests comment threads returned by the YouTube adapter', async () => {
      jest.spyOn(SocialProviderAccountModel, 'find').mockResolvedValue([
        mockConnectedAccount({
          provider: 'youtube',
          providerAccountId: 'channel-1',
          providerAccountType: 'youtube_channel',
        }),
      ] as any);
      (loadDecryptedCredentials as jest.Mock).mockResolvedValue({ accessToken: 'yt-token' });
      jest.spyOn(providerRegistry, 'get').mockReturnValue({
        listRecentComments: jest.fn().mockResolvedValue([
          {
            provider: 'youtube',
            providerAccountId: 'channel-1',
            providerConversationId: 'comment:ytc-1',
            providerMessageId: 'ytc-1',
            customer: { id: 'uc-alex', name: 'Alex', handle: 'Alex' },
            text: 'Great video',
            sentAt: new Date(),
            metadata: { kind: 'comment', videoId: 'vid-1' },
          },
        ]),
      } as any);
      jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue(
        mockConnectedAccount({
          provider: 'youtube',
          providerAccountId: 'channel-1',
          providerAccountType: 'youtube_channel',
        }) as any
      );
      jest.spyOn(SocialAccountConnectionModel, 'findOne').mockResolvedValue({
        workspaceId: 'ws-1',
        status: 'active',
      } as any);
      jest.spyOn(SocialMessageModel, 'findOne').mockResolvedValue(null as any);
      jest.spyOn(SocialConversationModel, 'findOneAndUpdate').mockResolvedValue({
        _id: { toString: () => 'conv-yt' },
      } as any);
      jest.spyOn(SocialMessageModel, 'create').mockResolvedValue({} as any);

      const result = await inbox.syncProviderComments(['youtube']);
      expect(result.accounts).toBe(1);
      expect(result.comments).toBe(1);
    });

    it('skips duplicate provider message ids', async () => {
      jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue(
        mockConnectedAccount({ provider: 'youtube', providerAccountId: 'channel-1' }) as any
      );
      jest.spyOn(SocialAccountConnectionModel, 'findOne').mockResolvedValue({
        workspaceId: 'ws-1',
        status: 'active',
      } as any);
      jest.spyOn(SocialMessageModel, 'findOne').mockResolvedValue({
        conversationId: 'conv-yt',
      } as any);

      const result = await inbox.ingestNormalizedEvent({
        provider: 'youtube',
        providerEventId: 'ytc-1',
        providerAccountId: 'channel-1',
        eventType: 'youtube.comments',
        timestamp: new Date(),
        payload: {
          field: 'comments',
          id: 'ytc-1',
          text: 'Great video',
          from: { id: 'uc-alex', name: 'Alex' },
        },
      });

      expect(result.ingested).toBe(false);
      expect(result.reason).toBe('duplicate_message');
    });
  });

  describe('TC-INSIGHTS last published post', () => {
    it('returns not found when the publication is missing', async () => {
      jest.spyOn(PublicationModel, 'findOne').mockResolvedValue(null as any);
      await expect(insights.getPublicationInsights(tenant, 'missing')).rejects.toBeInstanceOf(
        NotFoundError
      );
    });

    it('refreshes and stores live insights on a published Facebook post', async () => {
      const publication: any = {
        _id: { toString: () => 'pub-1' },
        organizationId: 'org-1',
        workspaceId: 'ws-1',
        provider: 'facebook',
        socialProviderAccountId: 'acc-1',
        providerPublicationId: 'page-1_99',
        publicationMetadata: {},
        content: { text: 'Launch post' },
        save: jest.fn().mockResolvedValue(true),
      };
      jest.spyOn(PublicationModel, 'findOne').mockResolvedValue(publication);
      jest.spyOn(SocialProviderAccountModel, 'findById').mockResolvedValue(mockConnectedAccount() as any);
      (loadDecryptedCredentials as jest.Mock).mockResolvedValue({ accessToken: 'page-token' });
      jest.spyOn(providerRegistry, 'get').mockReturnValue({
        fetchPostInsights: jest.fn().mockResolvedValue({
          provider: 'facebook',
          providerPublicationId: 'page-1_99',
          fetchedAt: new Date().toISOString(),
          impressions: 1200,
          engagements: 80,
          reach: 900,
          clicks: 12,
          videoViews: 0,
          raw: {},
        }),
      } as any);

      const result = await insights.getPublicationInsights(tenant, 'pub-1');
      expect(result.impressions).toBe(1200);
      expect(publication.publicationMetadata.metrics.impressions).toBe(1200);
      expect(publication.save).toHaveBeenCalled();
    });

    it('returns the latest published post per Facebook, Instagram, and YouTube', async () => {
      jest.spyOn(PublicationModel, 'aggregate').mockResolvedValue([
        { _id: 'facebook', doc: { _id: 'pub-fb', provider: 'facebook', content: { text: 'FB' } } },
        { _id: 'instagram', doc: { _id: 'pub-ig', provider: 'instagram', content: { text: 'IG' } } },
        { _id: 'youtube', doc: { _id: 'pub-yt', provider: 'youtube', content: { text: 'YT' } } },
      ] as any);

      const makePub = (id: string, provider: string) => ({
        _id: { toString: () => id },
        organizationId: 'org-1',
        provider,
        socialProviderAccountId: 'acc-1',
        providerPublicationId: `${provider}-post`,
        publicationMetadata: {},
        content: { text: provider },
        save: jest.fn(),
      });

      jest
        .spyOn(PublicationModel, 'findById')
        .mockImplementation(async (id: any) => makePub(String(id), String(id).replace('pub-', '')) as any);
      jest.spyOn(SocialProviderAccountModel, 'findById').mockResolvedValue(mockConnectedAccount() as any);
      (loadDecryptedCredentials as jest.Mock).mockResolvedValue({ accessToken: 'token' });
      jest.spyOn(providerRegistry, 'get').mockReturnValue({
        fetchPostInsights: jest.fn().mockImplementation(async (input: any) => ({
          provider: input.account.providerAccountType.includes('instagram') ? 'instagram' : 'facebook',
          providerPublicationId: input.providerPublicationId,
          fetchedAt: new Date().toISOString(),
          impressions: 10,
          engagements: 1,
          raw: {},
        })),
      } as any);

      const result = await insights.getLatestPublishedInsights(tenant);
      expect(result.items).toHaveLength(3);
      expect(result.items.map((item) => item.publicationId).sort()).toEqual(['pub-fb', 'pub-ig', 'pub-yt']);
    });
  });
});
