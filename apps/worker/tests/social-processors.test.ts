import { RefreshCredentialsProcessor } from '../src/processors/social/refresh-credentials.processor';
import { ProcessWebhookProcessor } from '../src/processors/social/process-webhook.processor';
import { ProviderRegistry } from '@voxera/social';
import mongoose from 'mongoose';
import pino from 'pino';

describe('Social Worker Processors (Phase 4 Suite)', () => {
  const logger = pino({ level: 'silent' });
  const config = { redisUrl: 'redis://localhost:6379' };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('RefreshCredentialsProcessor', () => {
    it('should refresh eligible credentials and re-encrypt updated tokens', async () => {
      const mockRegistry = new ProviderRegistry();
      const meta = mockRegistry.get('meta');

      jest.spyOn(meta, 'refreshCredentials').mockResolvedValue({
        accessToken: 'brand-new-refreshed-token',
        expiresAt: new Date(Date.now() + 5184000000),
      });

      const mockCredential = {
        _id: 'cred-1',
        organizationId: 'org-1',
        socialProviderAccountId: 'acc-1',
        provider: 'meta',
        encryptedValue: {
          ciphertext: 'mockCipher',
          iv: 'mockIv',
          authTag: 'mockTag',
          algorithm: 'aes-256-gcm',
          keyVersion: 1,
        },
        scopes: ['pages_show_list'],
        tokenMetadata: {},
        save: jest.fn(),
      };

      const mockEncryptionService = {
        decrypt: jest.fn().mockReturnValue('old-token'),
        encrypt: jest.fn().mockReturnValue({
          ciphertext: 'newCipher',
          iv: 'newIv',
          authTag: 'newTag',
          algorithm: 'aes-256-gcm',
          keyVersion: 1,
        }),
        currentKeyVersion: jest.fn().mockReturnValue(1),
        reEncrypt: jest.fn(),
      };

      const processor = new RefreshCredentialsProcessor(
        logger,
        config,
        mockRegistry,
        mockEncryptionService as any
      );

      // Mock Mongoose model
      mongoose.models.social_provider_credential = {
        find: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue([mockCredential]),
        }),
      } as any;

      mongoose.models.outbox_event = {
        create: jest.fn().mockResolvedValue({}),
      } as any;

      const mockJob: any = {
        id: 'job-1',
        data: { organizationId: 'org-1' },
      };

      await (processor as any).process(mockJob, logger);

      expect(mockEncryptionService.decrypt).toHaveBeenCalled();
      expect(meta.refreshCredentials).toHaveBeenCalled();
      expect(mockEncryptionService.encrypt).toHaveBeenCalledWith('brand-new-refreshed-token');
      expect(mockCredential.save).toHaveBeenCalled();
    });
  });

  describe('ProcessWebhookProcessor', () => {
    it('should process pending webhook events and update status to processed', async () => {
      const processor = new ProcessWebhookProcessor(logger, config);

      const mockEvent = {
        _id: 'evt-doc-1',
        provider: 'meta',
        eventType: 'meta.page.feed',
        organizationId: 'org-1',
        save: jest.fn(),
      };

      mongoose.models.social_webhook_event = {
        find: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue([mockEvent]),
        }),
      } as any;

      mongoose.models.outbox_event = {
        create: jest.fn().mockResolvedValue({}),
      } as any;

      const mockJob: any = {
        id: 'job-webhook-1',
        data: {},
      };

      await (processor as any).process(mockJob, logger);

      expect(mockEvent.save).toHaveBeenCalled();
      expect(mockEvent.processingStatus).toBe('processed');
    });
  });
});
