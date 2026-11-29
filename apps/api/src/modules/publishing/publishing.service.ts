import { PublicationModel, IPublicationDocument } from '@voxera/db/models/publication.model';
import {
  PublicationAttemptModel,
  IPublicationAttemptDocument,
} from '@voxera/db/models/publication-attempt.model';
import { ContentItemModel } from '@voxera/db/models/content-item.model';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { SocialAccountConnectionModel } from '@voxera/db/models/social-account-connection.model';
import { SocialProviderCredentialModel } from '@voxera/db/models/social-provider-credential.model';
import { MediaAssetModel } from '@voxera/db/models/media-asset.model';
import { PublicationStateMachine } from '../publications/publication-state-machine';
import { OutboxEventModel } from '@voxera/db/models/outbox-event.model';
import { NotFoundError } from '../../common/errors/not-found-error';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { ConflictError } from '../../common/errors/conflict-error';
import { ForbiddenError } from '../../common/errors/forbidden-error';
import { providerRegistry, PublicationValidator, type PublishResult } from '@voxera/social';
import { EVENT_TYPES } from '@voxera/constants';
import type {
  TenantContext,
  PublishErrorCategory,
} from '@voxera/types';
import { storageService } from '../../common/services/storage.service';
import { encryptionService } from '../../common/services/encryption.service';
import { notifyPublicationStatus } from '../integrations/publish-notifier';
import { recordListeningMatches } from '../listening/listening.service';
import { notifyWorkspaceMembers } from '../notifications/workspace-notify';
import { enqueueAutomations } from '../automations/automation-runner';
import { continueRecurringPublication } from './queue.service';
import { v4 as uuidv4 } from 'uuid';
import { assertVendorAvailable, noteVendorResult, recordVendorUsage } from '../../common/vendors';

export class PublishingService {
  /**
   * Executes a publish attempt with pre-publish validation, credential decryption/refresh,
   * deterministic idempotency, multi-part thread execution, rate-limit and crash recovery.
   */
  async executePublish(
    publicationId: string,
    options: {
      correlationId?: string;
      actorId?: string | null;
      isManualRetry?: boolean;
    } = {}
  ): Promise<{ success: boolean; publication: IPublicationDocument; attempt: IPublicationAttemptDocument }> {
    const correlationId = options.correlationId || `pub_exec_${Date.now()}`;

    // 1. Fetch publication
    const publication = await PublicationModel.findById(publicationId);
    if (!publication || publication.deletedAt) {
      throw new NotFoundError('Publication not found');
    }
    if (publication.status === 'paused') {
      throw new BadRequestError('This publication is paused and will not publish.');
    }

    // 2. Fetch content item
    const contentItem = await ContentItemModel.findById(publication.contentItemId);
    if (!contentItem || contentItem.deletedAt) {
      throw new NotFoundError('Associated content item not found');
    }

    // 3. Final Pre-Publish Validation (Section 10)
    // Invariant: Content Version Drift Protection
    if (
      publication.scheduledContentVersion !== null &&
      publication.scheduledContentVersion !== contentItem.currentVersion
    ) {
      // Content version has drifted!
      publication.dispatchState = 'failed';
      await publication.save();

      await PublicationStateMachine.transition(publication, 'ready', {
        source: 'system',
        reason: `Content version drift: Scheduled for version ${publication.scheduledContentVersion} but content is now version ${contentItem.currentVersion}`,
        correlationId,
      });

      await OutboxEventModel.create({
        eventType: EVENT_TYPES.PUBLICATION.VERSION_DRIFT_DETECTED,
        payload: {
          publicationId: publication._id.toString(),
          scheduledVersion: publication.scheduledContentVersion,
          currentVersion: contentItem.currentVersion,
        },
        metadata: {
          eventId: uuidv4(),
          correlationId,
          causationId: null,
          source: 'voxera-publishing-engine',
          organizationId: publication.organizationId,
          workspaceId: publication.workspaceId,
          timestamp: new Date(),
        },
        deliveryStatus: 'pending',
      });

      throw new ConflictError(
        `Version drift detected: Publication was scheduled for version ${publication.scheduledContentVersion}, but content has changed to version ${contentItem.currentVersion}`
      );
    }

    // 4. Verify Social Account & Workspace Connection
    const socialAccount = await SocialProviderAccountModel.findOne({
      _id: publication.socialProviderAccountId,
      organizationId: publication.organizationId,
      deletedAt: null,
    });

    if (!socialAccount) {
      throw new NotFoundError('Target social provider account not found');
    }

    const connection = await SocialAccountConnectionModel.findOne({
      organizationId: publication.organizationId,
      workspaceId: publication.workspaceId,
      socialProviderAccountId: publication.socialProviderAccountId,
      status: 'active',
    });

    if (!connection) {
      throw new ForbiddenError('Social provider account is not connected to publication workspace');
    }

    // 5. Load and Validate Media Assets
    const mediaAssets = publication.mediaAssetIds?.length
      ? await MediaAssetModel.find({
          _id: { $in: publication.mediaAssetIds },
          organizationId: publication.organizationId,
          deletedAt: null,
        })
      : [];

    for (const media of mediaAssets) {
      if (media.processingStatus !== 'ready' && media.processingStatus !== 'uploaded') {
        throw new ConflictError(
          `Media asset ${media.originalFilename} is not ready (current status: ${media.processingStatus})`
        );
      }
    }

    // 6. Capability Validation Check
    const validation = PublicationValidator.validate({
      provider: publication.provider as any,
      accountType: socialAccount.providerAccountType,
      capabilities: socialAccount.capabilities as any,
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

    if (!validation.valid) {
      publication.validation = {
        isValid: false,
        validatedAt: new Date(),
        errors: validation.errors,
        warnings: validation.warnings,
      };
      await PublicationStateMachine.transition(publication, 'failed', {
        source: 'worker',
        reason: `Capability validation failed: ${validation.errors.map((e) => e.message).join('; ')}`,
        correlationId,
      });
      throw new BadRequestError('Pre-publish capability validation failed');
    }

    // 7. Retrieve, Decrypt and Check/Refresh Credentials (Section 11)
    const credentialDoc = await SocialProviderCredentialModel.findOne({
      socialProviderAccountId: socialAccount._id.toString(),
      organizationId: publication.organizationId,
    });

    if (!credentialDoc) {
      throw new NotFoundError('Credentials not found for social account');
    }

    const decryptedAccessToken = encryptionService.decrypt(credentialDoc.encryptedValue);
    const rawRefreshToken = (credentialDoc.tokenMetadata as any)?.encryptedRefreshToken
      ? encryptionService.decrypt((credentialDoc.tokenMetadata as any).encryptedRefreshToken)
      : null;

    let rawCredentials = {
      accessToken: decryptedAccessToken,
      refreshToken: rawRefreshToken || undefined,
      credentialType: credentialDoc.credentialType,
      scopes: credentialDoc.scopes,
      expiresAt: credentialDoc.expiresAt || undefined,
    };

    const adapter = providerRegistry.get(publication.provider as any);

    // Refresh credentials if expiring in < 5 minutes
    const nowMs = Date.now();
    if (credentialDoc.expiresAt && credentialDoc.expiresAt.getTime() - nowMs < 300000 && rawCredentials.refreshToken) {
      try {
        const refreshed = await adapter.refreshCredentials(rawCredentials);
        rawCredentials = {
          ...refreshed,
          credentialType: credentialDoc.credentialType,
          scopes: refreshed.scopes || credentialDoc.scopes || [],
          refreshToken: refreshed.refreshToken || undefined,
          expiresAt: refreshed.expiresAt || undefined,
        };

        // Persist refreshed credentials safely
        credentialDoc.encryptedValue = encryptionService.encrypt(refreshed.accessToken);
        if (refreshed.refreshToken) {
          credentialDoc.tokenMetadata = {
            ...(credentialDoc.tokenMetadata || {}),
            encryptedRefreshToken: encryptionService.encrypt(refreshed.refreshToken),
          };
        }
        credentialDoc.expiresAt = refreshed.expiresAt || null;
        credentialDoc.lastRefreshedAt = new Date();
        credentialDoc.status = 'active';
        await credentialDoc.save();

        await OutboxEventModel.create({
          eventType: EVENT_TYPES.SOCIAL.CREDENTIALS_REFRESHED,
          payload: { socialProviderAccountId: socialAccount._id.toString() },
          metadata: {
            eventId: uuidv4(),
            correlationId,
            causationId: null,
            source: 'voxera-publishing-engine',
            organizationId: publication.organizationId,
            timestamp: new Date(),
          },
          deliveryStatus: 'pending',
        });
      } catch (refreshErr: any) {
        await markAccountExpired({
          account: socialAccount,
          credential: credentialDoc,
          organizationId: publication.organizationId,
          workspaceId: publication.workspaceId,
        });

        await PublicationStateMachine.transition(publication, 'failed', {
          source: 'worker',
          reason: `Credential refresh failed: ${refreshErr.message}`,
          correlationId,
        });

        throw new ForbiddenError(`Credential refresh failed for ${publication.provider}`);
      }
    }

    // 8. Idempotency Key & Attempt Provisioning (Section 8)
    const attemptNumber = (publication.retryCount || 0) + 1;
    const contentVersion = contentItem.currentVersion;
    const idempotencyKey = `pub_${publication._id.toString()}_v${contentVersion}_att${attemptNumber}`;

    // Duplicate Check: Has an attempt with this idempotency key already succeeded?
    const existingSuccessfulAttempt = await PublicationAttemptModel.findOne({
      idempotencyKey,
      status: { $in: ['published', 'provider_accepted'] },
    });

    if (existingSuccessfulAttempt) {
      return {
        success: true,
        publication,
        attempt: existingSuccessfulAttempt,
      };
    }

    // Create durable PublicationAttempt document
    const attempt = await PublicationAttemptModel.create({
      organizationId: publication.organizationId,
      workspaceId: publication.workspaceId,
      publicationId: publication._id.toString(),
      contentItemId: contentItem._id.toString(),
      contentVersion,
      socialProviderAccountId: socialAccount._id.toString(),
      provider: publication.provider,
      attemptNumber,
      idempotencyKey,
      status: 'processing',
      queuedAt: new Date(),
      startedAt: new Date(),
      retryCount: publication.retryCount || 0,
      correlationId,
      providerRequestMetadata: {
        targetType: publication.targetType,
        providerAccountId: socialAccount.providerAccountId,
      },
    });

    publication.lastAttemptId = attempt._id.toString();
    publication.dispatchState = 'processing';
    await publication.save();

    await PublicationStateMachine.transition(publication, 'publishing', {
      source: 'worker',
      actorId: options.actorId,
      reason: `Publish attempt #${attemptNumber} started`,
      correlationId,
    });

    // 9. Execute Provider Publishing Adapter Call
    const publishInput = {
      account: {
        id: socialAccount._id.toString(),
        providerAccountId: socialAccount.providerAccountId,
        providerAccountType: socialAccount.providerAccountType,
        username: socialAccount.username,
        displayName: socialAccount.displayName,
      },
      credentials: rawCredentials,
      targetType: publication.targetType,
      content: publication.content,
      media: await Promise.all(
        mediaAssets.map(async (m) => ({
          id: m._id.toString(),
          url: await storageService.getSignedReadUrl(m.storageKey),
          mediaType: m.mediaType,
          mimeType: m.mimeType,
          width: m.width || undefined,
          height: m.height || undefined,
          durationSeconds: m.durationSeconds,
          altText:
            m.mediaType === 'image' && typeof (m.metadata as { altText?: unknown } | undefined)?.altText === 'string'
              ? String((m.metadata as { altText?: string }).altText).trim() || undefined
              : undefined,
        }))
      ),
      thread: (publication.thread || []).map((t) => ({
        position: t.position,
        text: t.text,
        media: [],
        providerOptions: t.providerOptions,
      })),
      providerOptions: publication.providerOptions || {},
      idempotencyKey,
    };

    let result!: PublishResult;
    // X bills every post (more for posts with a link): check the organization's allowance first.
    const xUnits = isXProvider(publication.provider) ? xPostUnits(publishInput.content, publishInput.thread) : null;
    if (xUnits) {
      try {
        await assertVendorAvailable('x', publication.organizationId, xUnits);
      } catch (limitError: any) {
        result = {
          success: false,
          providerPublicationId: null,
          providerPublicationUrl: null,
          error: { code: 'VENDOR_LIMIT', message: limitError.message || 'X posting is unavailable right now.', category: 'validation' },
        } as PublishResult;
      }
    }
    const publishStarted = Date.now();
    try {
      result ??= await adapter.publish(publishInput);
      if (xUnits && result.error?.code !== 'VENDOR_LIMIT') {
        noteVendorResult('x', result.success || result.error?.category === 'validation');
        await recordVendorUsage('x', publication.organizationId, {
          units: result.success ? xUnits : {},
          outcomes: result.success ? { post_published: 1 } : {},
          ok: result.success || result.error?.category === 'validation',
          latencyMs: Date.now() - publishStarted,
        });
      }
    } catch (networkError: any) {
      if (xUnits) {
        noteVendorResult('x', false);
        await recordVendorUsage('x', publication.organizationId, { ok: false, latencyMs: Date.now() - publishStarted });
      }
      // Network drop / crash during request -> Unknown state & reconciliation!
      attempt.status = 'unknown';
      attempt.errorCategory = 'network_uncertain';
      attempt.errorMessage = networkError.message || 'Network exception during provider request';
      await attempt.save();

      await OutboxEventModel.create({
        eventType: EVENT_TYPES.PUBLICATION.RECONCILIATION_REQUIRED,
        payload: {
          publicationId: publication._id.toString(),
          attemptId: attempt._id.toString(),
          idempotencyKey,
        },
        metadata: {
          eventId: uuidv4(),
          correlationId,
          causationId: null,
          source: 'voxera-publishing-engine',
          organizationId: publication.organizationId,
          workspaceId: publication.workspaceId,
          timestamp: new Date(),
        },
        deliveryStatus: 'pending',
      });

      return {
        success: false,
        publication,
        attempt,
      };
    }

    // 10. Process Publish Result
    if (result.success) {
      attempt.status = 'published';
      attempt.completedAt = new Date();
      attempt.providerPublicationId = result.providerPublicationId;
      attempt.providerPublicationUrl = result.providerPublicationUrl;
      attempt.executionPlan = (result.executionPlan as any) || [];
      await attempt.save();

      publication.providerPublicationId = result.providerPublicationId;
      publication.providerPublicationUrl = result.providerPublicationUrl;
      publication.publishedAt = new Date();
      publication.dispatchState = 'completed';

      if (publication.provider === 'youtube' && result.providerPublicationId) {
        try {
          const live = await adapter.getPublishStatus({
            account: publishInput.account,
            credentials: rawCredentials,
            providerPublicationId: result.providerPublicationId,
          });
          publication.publicationMetadata = {
            ...(publication.publicationMetadata || {}),
            youtubeProcessing: live,
          };
          if (live.url) {
            publication.providerPublicationUrl = live.url;
            attempt.providerPublicationUrl = live.url;
          }
        } catch {
          // Processing status is best-effort after a successful upload.
        }
      }

      await publication.save();
      if (publication.provider === 'youtube') await attempt.save();

      await PublicationStateMachine.transition(publication, 'published', {
        source: 'worker',
        actorId: options.actorId,
        reason: 'Successfully published to destination network',
        correlationId,
        extraPayload: {
          providerPublicationId: result.providerPublicationId,
          providerPublicationUrl: result.providerPublicationUrl,
        },
      });

      void followPublication(publication, 'live');

      return { success: true, publication, attempt };
    } else {
      // Handle Failure & Retries
      const errorCategory: PublishErrorCategory = result.error?.category || 'transient';

      attempt.status = 'failed';
      attempt.failedAt = new Date();
      attempt.errorCode = result.error?.code || 'PUBLISH_FAILED';
      attempt.errorMessage = result.error?.message || 'Publishing failed';
      attempt.errorCategory = errorCategory;
      attempt.executionPlan = (result.executionPlan as any) || [];
      await attempt.save();

      const isRetryable =
        (errorCategory === 'transient' || errorCategory === 'rate_limited') &&
        attemptNumber < publication.maxRetries;

      if (isRetryable) {
        attempt.status = 'retry_scheduled';
        await attempt.save();

        publication.retryCount = attemptNumber;
        publication.dispatchState = 'pending'; // Allow scheduler or retry worker to claim
        await publication.save();

        await PublicationStateMachine.transition(publication, 'retrying', {
          source: 'worker',
          reason: `Publish attempt #${attemptNumber} failed (${result.error?.message}). Scheduled for retry.`,
          correlationId,
        });

        if (errorCategory === 'rate_limited') {
          await OutboxEventModel.create({
            eventType: EVENT_TYPES.PUBLICATION.RATE_LIMITED,
            payload: {
              publicationId: publication._id.toString(),
              attemptNumber,
              provider: publication.provider,
            },
            metadata: {
              eventId: uuidv4(),
              correlationId,
              causationId: null,
              source: 'voxera-publishing-engine',
              organizationId: publication.organizationId,
              workspaceId: publication.workspaceId,
              timestamp: new Date(),
            },
            deliveryStatus: 'pending',
          });
        }
      } else {
        // Terminal Failure / Dead-letter
        publication.dispatchState = 'failed';
        await publication.save();

        await PublicationStateMachine.transition(publication, 'failed', {
          source: 'worker',
          reason: `Terminal publication failure: ${result.error?.message}`,
          correlationId,
        });

        if (errorCategory === 'credential') {
          await markAccountExpired({
            account: socialAccount,
            credential: credentialDoc,
            organizationId: publication.organizationId,
            workspaceId: publication.workspaceId,
          });
        }

        void followPublication(publication, 'failed', result.error?.message);

        if (attemptNumber >= publication.maxRetries) {
          await OutboxEventModel.create({
            eventType: EVENT_TYPES.PUBLICATION.DEAD_LETTERED,
            payload: {
              publicationId: publication._id.toString(),
              attemptId: attempt._id.toString(),
              error: result.error,
            },
            metadata: {
              eventId: uuidv4(),
              correlationId,
              causationId: null,
              source: 'voxera-publishing-engine',
              organizationId: publication.organizationId,
              workspaceId: publication.workspaceId,
              timestamp: new Date(),
            },
            deliveryStatus: 'pending',
          });
        }
      }

      return { success: false, publication, attempt };
    }
  }

  /**
   * Safely reconciles uncertain publication status following network drops.
   */
  async reconcilePublicationAttempt(
    publicationId: string,
    attemptId: string
  ): Promise<{ reconciled: boolean; status: string }> {
    const publication = await PublicationModel.findById(publicationId);
    const attempt = await PublicationAttemptModel.findById(attemptId);

    if (!publication || !attempt) {
      throw new NotFoundError('Publication or attempt not found for reconciliation');
    }

    const socialAccount = await SocialProviderAccountModel.findById(publication.socialProviderAccountId);
    const credentialDoc = await SocialProviderCredentialModel.findOne({
      socialProviderAccountId: publication.socialProviderAccountId,
    });

    if (!socialAccount || !credentialDoc) {
      return { reconciled: false, status: 'unresolved' };
    }

    const decryptedAccessToken = encryptionService.decrypt(credentialDoc.encryptedValue);
    const adapter = providerRegistry.get(publication.provider as any);

    const recon = await adapter.reconcilePublication({
      account: {
        id: socialAccount._id.toString(),
        providerAccountId: socialAccount.providerAccountId,
        providerAccountType: socialAccount.providerAccountType,
      },
      credentials: {
        accessToken: decryptedAccessToken,
        credentialType: credentialDoc.credentialType,
      },
      idempotencyKey: attempt.idempotencyKey,
      providerPublicationId: attempt.providerPublicationId || undefined,
      textSnippet: publication.content?.text?.substring(0, 50),
    });

    if (recon.reconciled && recon.status === 'published') {
      attempt.status = 'published';
      attempt.completedAt = new Date();
      attempt.providerPublicationId = recon.providerPublicationId || attempt.providerPublicationId;
      attempt.providerPublicationUrl = recon.providerPublicationUrl || attempt.providerPublicationUrl;
      await attempt.save();

      publication.providerPublicationId = attempt.providerPublicationId;
      publication.providerPublicationUrl = attempt.providerPublicationUrl;
      publication.publishedAt = new Date();
      publication.dispatchState = 'completed';
      await publication.save();

      await PublicationStateMachine.transition(publication, 'published', {
        source: 'reconciliation',
        reason: 'Confirmed published via provider reconciliation probe',
        correlationId: attempt.correlationId || undefined,
      });

      void followPublication(publication, 'live');

      await OutboxEventModel.create({
        eventType: EVENT_TYPES.PUBLICATION.RECONCILED,
        payload: {
          publicationId: publication._id.toString(),
          attemptId: attempt._id.toString(),
          status: 'published',
        },
        metadata: {
          eventId: uuidv4(),
          correlationId: attempt.correlationId || uuidv4(),
          causationId: null,
          source: 'voxera-reconciliation-engine',
          organizationId: publication.organizationId,
          workspaceId: publication.workspaceId,
          timestamp: new Date(),
        },
        deliveryStatus: 'pending',
      });

      return { reconciled: true, status: 'published' };
    } else if (recon.reconciled && recon.status === 'not_published') {
      attempt.status = 'failed';
      attempt.failedAt = new Date();
      await attempt.save();

      await PublicationStateMachine.transition(publication, 'retrying', {
        source: 'reconciliation',
        reason: 'Confirmed not published via provider probe; safe for retry',
        correlationId: attempt.correlationId || undefined,
      });

      return { reconciled: true, status: 'retrying' };
    }

    return { reconciled: false, status: 'unresolved' };
  }

  /**
   * Retrieves publish attempt history for a publication.
   */
  async getPublicationAttempts(
    tenantContext: TenantContext,
    publicationId: string
  ): Promise<IPublicationAttemptDocument[]> {
    return PublicationAttemptModel.find({
      publicationId,
      organizationId: tenantContext.organizationId,
    })
      .sort({ attemptNumber: -1 })
      .exec();
  }

  /**
   * Manual retry for failed or dead-lettered publication.
   */
  async manualRetry(
    userId: string,
    tenantContext: TenantContext,
    publicationId: string,
    reason?: string
  ): Promise<{ success: boolean; publication: IPublicationDocument }> {
    const publication = await PublicationModel.findOne({
      _id: publicationId,
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    });

    if (!publication) {
      throw new NotFoundError('Publication not found');
    }

    if (publication.status !== 'failed' && publication.status !== 'cancelled') {
      throw new ConflictError(`Cannot retry publication in current status '${publication.status}'`);
    }

    publication.retryCount = 0; // Reset retry count for manual retry
    publication.dispatchState = 'pending';
    publication.updatedBy = userId;
    await publication.save();

    await PublicationStateMachine.transition(publication, 'ready', {
      source: 'user',
      actorId: userId,
      reason: reason || 'Manual retry initiated by user',
      correlationId: tenantContext.requestId,
    });

    // Trigger immediate publish
    const exec = await this.executePublish(publicationId, {
      correlationId: tenantContext.requestId,
      actorId: userId,
      isManualRetry: true,
    });

    return { success: exec.success, publication: exec.publication };
  }
}

async function markAccountExpired(input: {
  account: {
    status: string;
    displayName?: string | null;
    username?: string | null;
    provider: string;
    save(): Promise<unknown>;
  };
  credential: { status: string; save(): Promise<unknown> };
  organizationId: string;
  workspaceId: string;
}) {
  try {
    if (input.account.status === 'expired') return;
    input.account.status = 'expired';
    await input.account.save();
  } catch {
    return;
  }
  input.credential.status = 'expired';
  await input.credential.save().catch(() => undefined);
  const name = input.account.displayName || input.account.username || input.account.provider;
  await enqueueAutomations({
    trigger: 'social.account_expired',
    organizationId: input.organizationId,
    workspaceId: input.workspaceId,
    provider: input.account.provider,
    title: name,
    text: `${name} can no longer publish.`,
  }).catch(() => undefined);
}

function followPublication(publication: IPublicationDocument, status: 'live' | 'failed', error?: string) {
  void notifyPublicationStatus(publication, status, error).catch(() => undefined);
  const text = publication.content?.text || '';
  void notifyWorkspaceMembers({
    organizationId: publication.organizationId,
    workspaceId: publication.workspaceId,
    category: 'publication',
    title: status === 'live' ? 'Post is live' : 'Post failed',
    message: (error ? `${publication.provider}: ${error}` : `${publication.provider}: ${text}`).slice(0, 180),
    deepLink: '/history',
  }).catch(() => undefined);
  void enqueueAutomations({
    trigger: status === 'live' ? 'publication.completed' : 'publication.failed',
    organizationId: publication.organizationId,
    workspaceId: publication.workspaceId,
    provider: publication.provider,
    text,
    title: publication.provider,
  }).catch(() => undefined);
  if (status === 'live') {
    void recordListeningMatches({
      organizationId: publication.organizationId,
      workspaceId: publication.workspaceId,
      provider: publication.provider,
      sourceId: publication._id.toString(),
      text,
      authorName: 'Voxera',
      authorHandle: publication.provider,
      publishedAt: publication.publishedAt || new Date(),
      url: publication.providerPublicationUrl,
    }).catch(() => undefined);
    void continueRecurringPublication(publication).catch(() => undefined);
  }
}

export const publishingService = new PublishingService();


/** X is metered: the publication's provider may be stored as "x" or "twitter". */
export function isXProvider(provider: string) {
  return provider === 'x' || provider === 'twitter';
}

const LINK = /https?:\/\/\S+/i;

/** Billable X posts for a publication: one per post in the thread, priced higher when it carries a link. */
export function xPostUnits(content: { text?: string; link?: string | null } | undefined, thread: Array<{ text?: string }> = []) {
  const posts = [{ text: content?.text || '', link: content?.link || '' }, ...thread.map((t) => ({ text: t.text || '', link: '' }))];
  const units: Record<string, number> = {};
  for (const p of posts) {
    const unit = LINK.test(p.text) || p.link ? 'post_with_link' : 'post';
    units[unit] = (units[unit] || 0) + 1;
  }
  return units;
}
