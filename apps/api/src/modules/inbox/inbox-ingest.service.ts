import { SocialConversationModel } from '@voxera/db/models/social-conversation.model';
import { SocialMessageModel } from '@voxera/db/models/social-message.model';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { SocialAccountConnectionModel } from '@voxera/db/models/social-account-connection.model';
import { SocialWebhookEventModel } from '@voxera/db/models/social-webhook-event.model';
import { loadDecryptedCredentials } from '../social/social-credentials.helper';
import { providerRegistry } from '../social/provider-registry.service';
import { notifyInboxComment } from '../integrations/publish-notifier';
import { applyCommentSentiment, recordListeningMatches } from '../listening/listening.service';
import { upsertInboxContact } from './inbox.service';
import { notifyWorkspaceMembers } from '../notifications/workspace-notify';
import { onIncomingMessage } from '../inbox-automation/inbox-automation.service';
import type { NormalizedWebhookEvent, ProviderInboxComment } from '@voxera/social';
import type { SocialProviderType } from '@voxera/types';

const RECENT_COMMENT_MS = 60 * 60 * 1000;

export interface InboxIngestResult {
  ingested: boolean;
  conversationId?: string;
  organizationId?: string;
  workspaceId?: string;
  reason?: string;
}

export class InboxIngestService {
  async ingestNormalizedEvent(event: NormalizedWebhookEvent): Promise<InboxIngestResult> {
    const mapped = mapWebhookEventToComment(event);
    if (!mapped) {
      return { ingested: false, reason: 'not_an_inbox_event' };
    }
    return this.upsertIncoming(mapped, event.provider);
  }

  async processPendingWebhookEvents(limit = 100): Promise<{ processed: number; ingested: number }> {
    const events = await SocialWebhookEventModel.find({ processingStatus: 'pending' })
      .sort({ receivedAt: 1 })
      .limit(limit);

    let ingested = 0;
    for (const doc of events) {
      doc.processingStatus = 'processing';
      await doc.save();
      try {
        const result = await this.ingestNormalizedEvent({
          provider: doc.provider as any,
          providerEventId: doc.providerEventId,
          providerAccountId: doc.socialProviderAccountId || undefined,
          eventType: doc.eventType,
          timestamp: doc.receivedAt,
          payload: (doc.payload || {}) as Record<string, unknown>,
        });
        if (result.ingested) {
          ingested += 1;
          // Webhook messages (Facebook, Instagram, WhatsApp…) get the same treatment as polled
          // comments: notifications, reply-time timer, away message and automation rules.
          if (result.organizationId && result.workspaceId && result.conversationId) {
            const mapped = mapWebhookEventToComment({
              provider: doc.provider as any,
              providerEventId: doc.providerEventId,
              providerAccountId: doc.socialProviderAccountId || undefined,
              eventType: doc.eventType,
              timestamp: doc.receivedAt,
              payload: (doc.payload || {}) as Record<string, unknown>,
            });
            const text = mapped?.text || '';
            // Notify for direct messages only: busy pages get hundreds of comments an hour, which
            // would flood every member's phone. Comments still land in the inbox and run automations.
            if ((mapped?.metadata as { kind?: string } | undefined)?.kind === 'message') await notifyWorkspaceMembers({
              organizationId: result.organizationId,
              workspaceId: result.workspaceId,
              category: 'inbox',
              title: 'New message',
              message: `New ${doc.provider} message: ${text.replace(/\s+/g, ' ').trim().slice(0, 180)}`,
              deepLink: `/inbox/${result.conversationId}`,
              metadata: { conversationId: result.conversationId },
            }).catch(() => undefined);
            await onIncomingMessage({
              organizationId: result.organizationId,
              workspaceId: result.workspaceId,
              conversationId: result.conversationId,
              text,
              provider: doc.provider,
            }).catch(() => undefined);
          }
        }
        doc.processingStatus = 'processed';
        doc.processedAt = new Date();
        await doc.save();
      } catch {
        doc.processingStatus = 'failed';
        doc.retryCount = (doc.retryCount || 0) + 1;
        await doc.save();
      }
    }

    return { processed: events.length, ingested };
  }

  async syncProviderComments(providers: string[] = ['youtube']): Promise<{ accounts: number; comments: number }> {
    const accounts = await SocialProviderAccountModel.find({
      provider: { $in: providers as SocialProviderType[] },
      status: 'active',
      deletedAt: null,
    });

    let comments = 0;
    for (const account of accounts) {
      const adapter = providerRegistry.get(account.provider);
      if (!adapter.listRecentComments) continue;

      const credentials = await loadDecryptedCredentials(
        account._id.toString(),
        account.organizationId
      );
      if (!credentials) continue;

      let recent: ProviderInboxComment[] = [];
      try {
        recent = await adapter.listRecentComments({
          credentials,
          account: {
            id: account._id.toString(),
            providerAccountId: account.providerAccountId,
            providerAccountType: account.providerAccountType,
            username: account.username,
            displayName: account.displayName,
          },
        });
      } catch {
        continue;
      }

      for (const comment of recent) {
        const result = await this.upsertIncoming(comment, account.provider);
        if (!result.ingested) continue;
        comments += 1;
        const sentAt = comment.sentAt instanceof Date ? comment.sentAt.getTime() : new Date(comment.sentAt).getTime();
        if (result.organizationId && result.workspaceId && Number.isFinite(sentAt) && Date.now() - sentAt <= RECENT_COMMENT_MS) {
          const provider = comment.provider || account.provider;
          const sentence = `New ${provider} comment: ${comment.text.replace(/\s+/g, ' ').trim().slice(0, 180)}`;
          await notifyInboxComment({
            organizationId: result.organizationId,
            workspaceId: result.workspaceId,
            provider,
            text: comment.text,
          }).catch(() => undefined);
          await notifyWorkspaceMembers({
            organizationId: result.organizationId,
            workspaceId: result.workspaceId,
            category: 'inbox',
            title: 'New comment',
            message: sentence,
            deepLink: '/inbox',
          }).catch(() => undefined);
          if (result.conversationId) {
            await onIncomingMessage({
              organizationId: result.organizationId,
              workspaceId: result.workspaceId,
              conversationId: result.conversationId,
              text: comment.text,
              provider,
            }).catch(() => undefined);
          }
        }
      }
    }

    return { accounts: accounts.length, comments };
  }

  private async upsertIncoming(
    comment: ProviderInboxComment,
    fallbackProvider: string
  ): Promise<InboxIngestResult> {
    const account = await findAccountForInbox(comment.providerAccountId, comment.provider || fallbackProvider);
    if (!account) {
      return { ingested: false, reason: 'account_not_connected' };
    }

    const connection = await SocialAccountConnectionModel.findOne({
      socialProviderAccountId: account._id.toString(),
      organizationId: account.organizationId,
      status: 'active',
    });
    if (!connection) {
      return { ingested: false, reason: 'no_workspace_connection' };
    }

    const provider = (comment.provider || account.provider) as SocialProviderType;
    const connectionWorkspaceId = connection.workspaceId;

    const existing = await SocialMessageModel.findOne({
      organizationId: account.organizationId,
      provider,
      providerMessageId: comment.providerMessageId,
    });
    if (existing) {
      return { ingested: false, conversationId: existing.conversationId, reason: 'duplicate_message' };
    }

    const conversation = await SocialConversationModel.findOneAndUpdate(
      {
        organizationId: account.organizationId,
        provider,
        providerConversationId: comment.providerConversationId,
      },
      {
        $set: {
          workspaceId: connectionWorkspaceId,
          socialProviderAccountId: account._id.toString(),
          customer: {
            id: comment.customer.id,
            name: comment.customer.name,
            handle: comment.customer.handle,
          },
          lastMessageText: comment.text.slice(0, 500),
          lastMessageAt: comment.sentAt,
          status: 'open',
          metadata: comment.metadata || {},
          deletedAt: null,
        },
        $setOnInsert: {
          organizationId: account.organizationId,
          provider,
          providerConversationId: comment.providerConversationId,
          priority: 'normal',
          unreadCount: 0,
        },
        $inc: { unreadCount: 1 },
      },
      { upsert: true, returnDocument: 'after' }
    );

    try {
      await SocialMessageModel.create({
        organizationId: account.organizationId,
        workspaceId: connectionWorkspaceId,
        conversationId: conversation._id.toString(),
        provider,
        providerMessageId: comment.providerMessageId,
        direction: 'incoming',
        author: {
          id: comment.customer.id,
          name: comment.customer.name,
          handle: comment.customer.handle,
        },
        content: comment.text,
        isInternalNote: false,
        sentAt: comment.sentAt,
        deliveryStatus: 'delivered',
      });
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
      await SocialConversationModel.updateOne({ _id: conversation._id }, { $inc: { unreadCount: -1 } });
      return { ingested: false, conversationId: conversation._id.toString(), reason: 'duplicate_message' };
    }

    await upsertInboxContact({
      organizationId: account.organizationId,
      workspaceId: connectionWorkspaceId,
      customerId: comment.customer.id,
      name: comment.customer.name,
      handle: comment.customer.handle,
      conversationId: conversation._id.toString(),
      lastMessageAt: comment.sentAt,
    }).catch(() => undefined);

    await recordListeningMatches({
      organizationId: account.organizationId,
      workspaceId: connectionWorkspaceId,
      provider: comment.provider || fallbackProvider,
      sourceId: comment.providerMessageId,
      text: comment.text,
      authorName: comment.customer?.name || 'Someone',
      authorHandle: comment.customer?.handle || comment.provider || fallbackProvider,
      publishedAt: comment.sentAt,
    }).catch(() => undefined);

    await applyCommentSentiment({
      organizationId: account.organizationId,
      userId: account.createdBy,
      sourceId: comment.providerMessageId,
      text: comment.text,
    });

    return {
      ingested: true,
      conversationId: conversation._id.toString(),
      organizationId: account.organizationId,
      workspaceId: connectionWorkspaceId,
    };
  }
}

export const inboxIngestService = new InboxIngestService();

function findAccountForInbox(providerAccountId: string, provider: string) {
  const related =
    provider === 'facebook' || provider === 'instagram' || provider === 'meta'
      ? ['facebook', 'instagram', 'meta']
      : [provider];
  return SocialProviderAccountModel.findOne({
    providerAccountId,
    provider: { $in: related as SocialProviderType[] },
    deletedAt: null,
    status: { $ne: 'disconnected' },
  });
}

export function mapWebhookEventToComment(event: NormalizedWebhookEvent): ProviderInboxComment | null {
  const payload = event.payload || {};
  const eventType = event.eventType || '';
  const provider = String(event.provider || 'facebook');
  const accountId = event.providerAccountId || '';

  if (eventType.endsWith('.messaging') || eventType.includes('messaging')) {
    const message = (payload.message || {}) as Record<string, any>;
    const text = String(message.text || '').trim();
    if (!text || message.is_echo) return null;
    const sender = (payload.sender || {}) as Record<string, any>;
    const senderId = String(sender.id || '');
    if (!senderId || senderId === accountId) return null;

    return {
      provider,
      providerAccountId: accountId,
      providerConversationId: senderId,
      providerMessageId: String(message.mid || event.providerEventId),
      customer: {
        id: senderId,
        name: String(sender.name || 'Messenger user'),
        handle: String(sender.username || senderId),
      },
      text,
      sentAt: event.timestamp || new Date(),
      metadata: { kind: 'message' },
    };
  }

  const field = String(payload.field || eventType.split('.').pop() || '');
  const item = String(payload.item || '');
  const isComment =
    field === 'comments' ||
    field === 'feed' && item === 'comment' ||
    Boolean(payload.comment_id) ||
    (field === 'comments' && payload.text);

  if (!isComment) return null;

  const commentId = String(payload.comment_id || payload.id || event.providerEventId);
  const text = String(payload.message || payload.text || '').trim();
  if (!text || !commentId) return null;

  const from = (payload.from || {}) as Record<string, any>;
  const customerId = String(from.id || from.username || 'unknown');
  // The brand's own replies come back as comments from the Page/account itself. Treating them as
  // customer messages would start reply timers on our own replies, and loop with auto-replies.
  if (accountId && (String(from.id || '') === accountId || String(payload.sender_id || '') === accountId)) return null;

  const media = payload.media as { id?: string } | undefined;
  return {
    provider,
    providerAccountId: accountId,
    providerConversationId: `comment:${commentId}`,
    providerMessageId: commentId,
    customer: {
      id: customerId,
      name: String(from.name || from.username || 'Social commenter'),
      handle: String(from.username || from.name || customerId),
    },
    text,
    sentAt: event.timestamp || new Date(),
    metadata: {
      kind: 'comment',
      postId: payload.post_id || media?.id,
    },
  };
}
