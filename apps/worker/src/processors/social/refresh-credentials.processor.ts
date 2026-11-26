import { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import { ProviderRegistry } from '@voxera/social';
import { createEncryptionService } from '@voxera/utils';
import mongoose from 'mongoose';
import { EVENT_TYPES } from '@voxera/constants';
import { randomUUID } from 'crypto';

export interface RefreshCredentialsJobPayload {
  credentialId?: string;
  organizationId?: string;
}

/** Builds the credential cipher from ENCRYPTION_KEYS. There is deliberately no built-in fallback key. */
export function encryptionServiceFromEnv(env: NodeJS.ProcessEnv = process.env) {
  if (!env.ENCRYPTION_KEYS) throw new Error('ENCRYPTION_KEYS is required to refresh social credentials');
  let keys: Record<string, string>;
  try {
    keys = JSON.parse(env.ENCRYPTION_KEYS);
  } catch {
    throw new Error('ENCRYPTION_KEYS must be JSON mapping key versions to 64-character hex keys');
  }
  return createEncryptionService({ keys, activeKeyVersion: parseInt(env.ENCRYPTION_ACTIVE_KEY_VERSION || '1', 10) || 1 });
}

export class RefreshCredentialsProcessor extends BaseProcessor<RefreshCredentialsJobPayload> {
  protected readonly queueName = QUEUE_NAMES.SOCIAL_CREDENTIALS;
  protected readonly processorName = 'refresh-credentials-processor';
  private readonly registry: ProviderRegistry;
  private readonly encryptionService: ReturnType<typeof createEncryptionService>;

  constructor(
    logger: Logger,
    config: ProcessorConfig,
    registry?: ProviderRegistry,
    encryptionService?: ReturnType<typeof createEncryptionService>
  ) {
    super(logger, config);
    this.registry = registry || new ProviderRegistry();
    this.encryptionService = encryptionService || encryptionServiceFromEnv();
  }

  protected async process(
    job: Job<RefreshCredentialsJobPayload>,
    logger: Logger
  ): Promise<void> {
    const { credentialId, organizationId } = job.data;

    const CredentialModel = mongoose.models.social_provider_credential;
    const AccountModel = mongoose.models.social_provider_account;
    const OutboxModel = mongoose.models.outbox_event;

    if (!CredentialModel) {
      logger.warn('social_provider_credential model not registered in Mongoose');
      return;
    }

    const query: any = { status: 'active' };
    if (credentialId) {
      query._id = credentialId;
    } else {
      // Find credentials expiring in next 48 hours or past refreshAfter
      const threshold = new Date(Date.now() + 48 * 3600 * 1000);
      query.$or = [
        { expiresAt: { $lte: threshold, $ne: null } },
        { refreshAfter: { $lte: new Date(), $ne: null } },
      ];
    }
    if (organizationId) query.organizationId = organizationId;

    const credentials = await CredentialModel.find(query).limit(50);
    logger.info({ count: credentials.length }, 'Found credentials eligible for refresh');

    for (const cred of credentials) {
      try {
        const decryptedToken = this.encryptionService.decrypt(cred.encryptedValue);
        const adapter = this.registry.get(cred.provider);

        logger.info(
          { credentialId: cred._id, provider: cred.provider },
          'Refreshing social credentials'
        );

        const newTokens = await adapter.refreshCredentials({
          accessToken: decryptedToken,
          refreshToken: cred.tokenMetadata?.refreshToken || undefined,
          scopes: cred.scopes,
        });

        const reEncrypted = this.encryptionService.encrypt(newTokens.accessToken);

        cred.encryptedValue = reEncrypted;
        cred.encryptionKeyVersion = reEncrypted.keyVersion;
        cred.expiresAt = newTokens.expiresAt || null;
        cred.refreshAfter = newTokens.refreshAfter || null;
        cred.lastRefreshedAt = new Date();
        cred.lastValidatedAt = new Date();
        cred.refreshFailureCount = 0;
        cred.status = 'active';

        if (newTokens.refreshToken) {
          cred.tokenMetadata = {
            ...cred.tokenMetadata,
            refreshToken: newTokens.refreshToken,
          };
        }

        await cred.save();

        if (OutboxModel) {
          await OutboxModel.create({
            eventType: EVENT_TYPES.SOCIAL.CREDENTIALS_REFRESHED,
            payload: {
              credentialId: cred._id.toString(),
              socialProviderAccountId: cred.socialProviderAccountId,
              organizationId: cred.organizationId,
              provider: cred.provider,
            },
            metadata: {
              eventId: randomUUID(),
              correlationId: randomUUID(),
              causationId: null,
              source: 'refresh-credentials-processor',
              organizationId: cred.organizationId,
              timestamp: new Date(),
            },
            deliveryStatus: 'pending',
          });
        }

        logger.info(
          { credentialId: cred._id, provider: cred.provider },
          'Social credentials successfully refreshed'
        );
      } catch (err: any) {
        logger.error(
          { credentialId: cred._id, provider: cred.provider, error: err.message },
          'Failed to refresh credentials'
        );

        cred.refreshFailureCount = (cred.refreshFailureCount || 0) + 1;
        if (cred.refreshFailureCount >= 3) {
          cred.status = 'invalid';
          if (AccountModel) {
            await AccountModel.updateOne(
              { _id: cred.socialProviderAccountId },
              { status: 'invalid' }
            );
          }

          if (OutboxModel) {
            await OutboxModel.create({
              eventType: EVENT_TYPES.SOCIAL.CREDENTIALS_INVALID,
              payload: {
                credentialId: cred._id.toString(),
                socialProviderAccountId: cred.socialProviderAccountId,
                organizationId: cred.organizationId,
                provider: cred.provider,
                reason: err.message,
              },
              metadata: {
                eventId: randomUUID(),
                correlationId: randomUUID(),
                causationId: null,
                source: 'refresh-credentials-processor',
                organizationId: cred.organizationId,
                timestamp: new Date(),
              },
              deliveryStatus: 'pending',
            });
          }
        }
        await cred.save();
      }
    }
  }
}
