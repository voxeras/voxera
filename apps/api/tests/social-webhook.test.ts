import { SocialWebhookService } from '../src/modules/social/webhooks/social-webhook.service';
import { SocialWebhookEventModel } from '../src/database/models/social-webhook-event.model';
import { SocialProviderAccountModel } from '../src/database/models/social-provider-account.model';
import { OutboxEventModel } from '../src/database/models/outbox-event.model';
import { ProviderRegistry } from '@voxera/social';
import { SocialWebhookSignatureInvalidError } from '@voxera/social';

describe('Social Webhook Ingestion & Signature Verification (Phase 4 Suite)', () => {
  let webhookService: SocialWebhookService;
  let mockRegistry: ProviderRegistry;

  beforeEach(() => {
    jest.clearAllMocks();

    mockRegistry = new ProviderRegistry({
      meta: {
        clientId: 'app-1',
        clientSecret: 'secret-1',
        redirectUri: 'http://localhost/callback',
        webhookVerifyToken: 'meta-verify-123',
        webhookSecret: 'meta-app-secret-32-chars-long!',
      },
    });

    webhookService = new SocialWebhookService(mockRegistry);

    jest.spyOn(OutboxEventModel, 'create').mockResolvedValue({} as any);
    jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue({
      organizationId: 'org-test-123',
    } as any);
  });

  describe('Webhook Verification Challenge', () => {
    it('should verify Meta subscription challenge token and return challenge', async () => {
      const result = await webhookService.handleVerification('meta', {
        headers: {},
        rawBody: '',
        query: {
          'hub.mode': 'subscribe',
          'hub.verify_token': 'meta-verify-123',
          'hub.challenge': '99887766',
        },
      });

      expect(result.isValid).toBe(true);
      expect(result.challengeResponse).toBe('99887766');
    });

    it('should reject invalid challenge verify token', async () => {
      const result = await webhookService.handleVerification('meta', {
        headers: {},
        rawBody: '',
        query: {
          'hub.mode': 'subscribe',
          'hub.verify_token': 'wrong-token',
          'hub.challenge': '99887766',
        },
      });

      expect(result.isValid).toBe(false);
    });
  });

  describe('Webhook Payload Ingestion & Signature Protection', () => {
    it('should reject payload with invalid signature', async () => {
      await expect(
        webhookService.handlePayload(
          'meta',
          {
            headers: { 'x-hub-signature-256': 'sha256=invalid-signature' },
            rawBody: '{"object":"page","entry":[]}',
            query: {},
          },
          { object: 'page', entry: [] }
        )
      ).rejects.toThrow(SocialWebhookSignatureInvalidError);
    });

    it('should parse and persist valid webhook events and emit social.webhook.received', async () => {
      const adapter = mockRegistry.get('meta');
      jest.spyOn(adapter, 'verifyWebhook').mockResolvedValue({ isValid: true });
      jest.spyOn(adapter, 'parseWebhookEvent').mockResolvedValue([
        {
          provider: 'meta',
          providerEventId: 'evt-1001',
          providerAccountId: 'page-100',
          eventType: 'meta.page.feed',
          timestamp: new Date(),
          payload: { item: 'post', verb: 'add' },
        },
      ]);

      jest.spyOn(SocialWebhookEventModel, 'findOneAndUpdate').mockResolvedValue({
        _id: 'webhook-doc-1',
      } as any);

      const result = await webhookService.handlePayload(
        'meta',
        {
          headers: {},
          rawBody: '{"object":"page"}',
          query: {},
        },
        { object: 'page' }
      );

      expect(result.received).toBe(1);
      expect(result.eventIds).toContain('webhook-doc-1');
      expect(OutboxEventModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'social.webhook.received',
        })
      );
    });
  });
});
