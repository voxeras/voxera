import { SocialConversationModel } from '@voxera/db/models/social-conversation.model';
import { SocialMessageModel } from '@voxera/db/models/social-message.model';
import { CannedReplyModel } from '@voxera/db/models/canned-reply.model';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { SocialProviderCredentialModel } from '@voxera/db/models/social-provider-credential.model';
import { NotFoundError } from '../../common/errors';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { encryptionService } from '../../common/services/encryption.service';
import { providerRegistry } from '../social/provider-registry.service';
import { loadDecryptedCredentials } from '../social/social-credentials.helper';
import { MetaStudioClient } from '@voxera/social';
import { UserModel } from '@voxera/db/models/user.model';
import { emailService } from '../auth/email/email.service';
import { config } from '../../config/index';
import { AiService } from '../ai/ai.service';
import { InboxContactModel, type InboxContactStage } from '@voxera/db/models/inbox-contact.model';
import { IntegrationModel } from '@voxera/db/models/integration.model';
import { decryptIntegrationSecret } from '../integrations/integrations.service';
import { buildSuggestionPrompt, parseSuggestions } from './reply-suggestions';

export class InboxService {
  public async listConversations(
    organizationId: string,
    workspaceId: string,
    filters?: { status?: string; priority?: string; provider?: string; search?: string }
  ) {
    if (!workspaceId) {
      throw new BadRequestError('Workspace context is required');
    }
    const query: any = { organizationId, workspaceId, deletedAt: null };
    if (filters?.status && filters.status !== 'all') query.status = filters.status;
    if (filters?.priority && filters.priority !== 'all') query.priority = filters.priority;
    if (filters?.provider && filters.provider !== 'all') query.provider = filters.provider;
    if (filters?.search) {
      query.$or = [
        { 'customer.name': { $regex: filters.search, $options: 'i' } },
        { 'customer.handle': { $regex: filters.search, $options: 'i' } },
        { lastMessageText: { $regex: filters.search, $options: 'i' } },
      ];
    }

    const conversations = await SocialConversationModel.find(query).sort({ lastMessageAt: -1 }).limit(50);

    return conversations.map((c) => this.presentConversation(c));
  }

  public async listContacts(organizationId: string, workspaceId: string) {
    if (!workspaceId) {
      throw new BadRequestError('Workspace context is required');
    }
    const conversations = await SocialConversationModel.find({
      organizationId,
      workspaceId,
      deletedAt: null,
    }).sort({ lastMessageAt: -1 });

    for (const conversation of conversations) {
      if (!conversation.customer?.id) continue;
      await upsertInboxContact({
        organizationId,
        workspaceId,
        customerId: conversation.customer.id,
        name: conversation.customer.name,
        handle: conversation.customer.handle,
        email: conversation.customer.email || null,
        conversationId: conversation._id.toString(),
        lastMessageAt: conversation.lastMessageAt,
        tags: conversation.customer.tags || [],
        notes: conversation.customer.notes || [],
      });
    }

    const contacts = await InboxContactModel.find({
      organizationId,
      workspaceId,
      deletedAt: null,
    }).sort({ lastMessageAt: -1 });

    const cases = await SocialConversationModel.find({
      organizationId,
      workspaceId,
      deletedAt: null,
      'customer.id': { $in: contacts.map((contact) => contact.customerId) },
    }).select('customer.id status priority assignedToUserId dueAt lastMessageText lastMessageAt');

    return contacts.map((contact) => {
      const openCases = cases.filter(
        (conversation) => conversation.customer?.id === contact.customerId && conversation.status !== 'resolved' && conversation.status !== 'closed'
      );
      return {
        id: contact.customerId,
        contactId: contact._id.toString(),
        name: contact.name,
        handle: contact.handle,
        email: contact.email,
        company: contact.company,
        stage: contact.stage,
        tags: contact.tags,
        notes: contact.notes,
        openCount: openCases.length,
        conversationCount: cases.filter((conversation) => conversation.customer?.id === contact.customerId).length,
        lastMessageAt: contact.lastMessageAt ? contact.lastMessageAt.toISOString() : new Date().toISOString(),
        conversationId: contact.lastConversationId || openCases[0]?._id.toString() || '',
        cases: openCases.map((conversation) => ({
          id: conversation._id.toString(),
          status: conversation.status,
          priority: conversation.priority,
          assignedToUserId: conversation.assignedToUserId || null,
          dueAt: conversation.dueAt ? conversation.dueAt.toISOString() : null,
          lastMessageText: conversation.lastMessageText,
        })),
      };
    });
  }

  public async updateContact(
    organizationId: string,
    workspaceId: string,
    customerId: string,
    updates: {
      stage?: InboxContactStage;
      company?: string | null;
      email?: string | null;
      tags?: string[];
      notes?: string[];
    }
  ) {
    const contact = await InboxContactModel.findOne({
      organizationId,
      workspaceId,
      customerId,
      deletedAt: null,
    });
    if (!contact) throw new NotFoundError('Contact not found');
    if (updates.stage) contact.stage = updates.stage;
    if (updates.company !== undefined) contact.company = updates.company;
    if (updates.email !== undefined) contact.email = updates.email;
    if (updates.tags) contact.tags = updates.tags;
    if (updates.notes) contact.notes = updates.notes;
    await contact.save();

    if (contact.lastConversationId) {
      await SocialConversationModel.updateMany(
        { organizationId, workspaceId, 'customer.id': customerId, deletedAt: null },
        {
          $set: {
            'customer.tags': contact.tags,
            'customer.notes': contact.notes,
            ...(contact.email ? { 'customer.email': contact.email } : {}),
          },
        }
      );
    }

    if (contact.email && /@/.test(contact.email)) {
      await upsertHubSpotContact(organizationId, workspaceId, contact.email, contact.name, contact.company);
    }

    const listed = await this.listContacts(organizationId, workspaceId);
    return listed.find((item) => item.id === customerId) || listed[0];
  }

  private presentConversation(c: {
    _id: { toString(): string };
    organizationId: string;
    workspaceId: string;
    socialProviderAccountId: string;
    provider: string;
    providerConversationId: string;
    customer: unknown;
    lastMessageText: string;
    lastMessageAt: Date;
    status: string;
    priority: string;
    assignedToUserId?: string | null;
    internalNotes?: string;
    dueAt?: Date | null;
    slaDueAt?: Date | null;
    slaBreachedAt?: Date | null;
    replyingUserId?: string | null;
    replyingUserName?: string | null;
    replyingAt?: Date | null;
    unreadCount: number;
    metadata?: { hidden?: boolean };
  }) {
    return {
      id: c._id.toString(),
      organizationId: c.organizationId,
      workspaceId: c.workspaceId,
      socialProviderAccountId: c.socialProviderAccountId,
      provider: c.provider,
      providerConversationId: c.providerConversationId,
      customer: c.customer,
      lastMessageText: c.lastMessageText,
      lastMessageAt: c.lastMessageAt.toISOString(),
      status: c.status,
      priority: c.priority,
      assignedToUserId: c.assignedToUserId,
      internalNotes: c.internalNotes || '',
      dueAt: c.dueAt ? c.dueAt.toISOString() : null,
      slaDueAt: c.slaDueAt ? c.slaDueAt.toISOString() : null,
      slaBreachedAt: c.slaBreachedAt ? c.slaBreachedAt.toISOString() : null,
      replyingUserId: c.replyingUserId || null,
      replyingUserName: c.replyingUserName || null,
      replyingAt: c.replyingAt ? c.replyingAt.toISOString() : null,
      unreadCount: c.unreadCount,
      commentHidden: Boolean((c.metadata as { hidden?: boolean } | undefined)?.hidden),
    };
  }

  public async getMessages(organizationId: string, conversationId: string, workspaceId?: string | null) {
    // The conversation must belong to this organization (and workspace), or it doesn't exist for the caller.
    if (!/^[0-9a-f]{24}$/i.test(conversationId)) throw new NotFoundError('Conversation not found');
    const conv = await SocialConversationModel.exists({ _id: conversationId, organizationId, ...(workspaceId ? { workspaceId } : {}), deletedAt: null });
    if (!conv) throw new NotFoundError('Conversation not found');
    const messages = await SocialMessageModel.find({
      organizationId,
      conversationId,
      deletedAt: null,
    }).sort({ sentAt: 1 });

    return messages.map((m) => ({
      id: m._id.toString(),
      conversationId: m.conversationId,
      provider: m.provider,
      providerMessageId: m.providerMessageId,
      direction: m.direction,
      author: m.author,
      content: m.content,
      isInternalNote: m.isInternalNote,
      attachments: m.attachments,
      sentAt: m.sentAt.toISOString(),
      deliveryStatus: m.deliveryStatus,
    }));
  }

  public async sendMessage(
    organizationId: string,
    workspaceId: string,
    conversationId: string,
    actor: { id: string; name: string },
    data: { content: string; isInternalNote?: boolean },
    /** automated: sent by an inbox automation, so it doesn't count as the team responding. */
    options: { automated?: boolean; /** Tappable answers, where the network has them (Messenger, Instagram). */ quickReplies?: string[] } = {}
  ) {
    if (!workspaceId) {
      throw new BadRequestError('Workspace context is required');
    }

    const conv = await SocialConversationModel.findOne({
      _id: conversationId,
      organizationId,
      workspaceId,
      deletedAt: null,
    });

    if (!conv) throw new NotFoundError('Conversation not found');

    let providerMessageId = `note-${Date.now()}`;
    let deliveryStatus: 'pending' | 'sent' | 'delivered' | 'failed' = 'delivered';

    if (!data.isInternalNote) {
      const account = await SocialProviderAccountModel.findOne({
        _id: conv.socialProviderAccountId,
        organizationId,
        deletedAt: null,
      });
      if (!account) throw new NotFoundError('Social account not found for this conversation');

      const credentials = await loadDecryptedCredentials(account._id.toString(), organizationId);
      if (!credentials?.accessToken) {
        throw new BadRequestError('No credentials available to send this reply');
      }

      const adapter = providerRegistry.get(conv.provider as any);
      if (!adapter.sendReply) {
        throw new BadRequestError(
          `${conv.provider} does not accept a reply from a normal app. An internal note can still be saved.`
        );
      }

      const reply = await adapter.sendReply({
        credentials,
        account: {
          id: account._id.toString(),
          providerAccountId: account.providerAccountId,
          providerAccountType: account.providerAccountType,
          username: account.username,
          displayName: account.displayName,
        },
        providerConversationId: conv.providerConversationId,
        customerId: conv.customer?.id,
        text: data.content,
        metadata: (conv.metadata as Record<string, unknown> | undefined) || {},
        ...(options.quickReplies?.length ? { quickReplies: options.quickReplies } : {}),
      });
      providerMessageId = reply.providerMessageId;
      deliveryStatus = 'sent';
    }

    const msg = await SocialMessageModel.create({
      organizationId,
      workspaceId,
      conversationId,
      provider: conv.provider,
      providerMessageId,
      direction: 'outgoing',
      author: {
        id: actor.id,
        name: actor.name,
        isAgent: true,
      },
      content: data.content,
      isInternalNote: Boolean(data.isInternalNote),
      sentAt: new Date(),
      deliveryStatus,
    });

    if (!data.isInternalNote) {
      conv.lastMessageText = data.content;
      conv.lastMessageAt = new Date();
      if (!options.automated) {
        // A person answered: any chatbot flow in this conversation stops.
        void import('../inbox-automation/chatbot.service')
          .then(({ stopChatbotForHuman }) => stopChatbotForHuman(conversationId))
          .catch(() => undefined);
        // A person answered: the reply-time target is met.
        conv.unreadCount = 0;
        conv.lastRespondedAt = new Date();
        conv.slaDueAt = null;
        conv.slaBreachedAt = null;
      }
      await conv.save();
    }

    return {
      id: msg._id.toString(),
      conversationId: msg.conversationId,
      provider: msg.provider,
      providerMessageId: msg.providerMessageId,
      direction: msg.direction,
      author: msg.author,
      content: msg.content,
      isInternalNote: msg.isInternalNote,
      sentAt: msg.sentAt.toISOString(),
      deliveryStatus: msg.deliveryStatus,
    };
  }

  public async updateConversation(
    organizationId: string,
    conversationId: string,
    updates: {
      status?: string;
      priority?: string;
      assignedToUserId?: string | null;
      tags?: string[];
      notes?: string | string[];
      internalNotes?: string;
      dueAt?: string | null;
      presence?: { userId: string; name: string };
    }
  ) {
    const conv = await SocialConversationModel.findOne({
      _id: conversationId,
      organizationId,
      deletedAt: null,
    });

    if (!conv) throw new NotFoundError('Conversation not found');

    const wasResolved = conv.status === 'resolved' || conv.status === 'closed';
    if (updates.status) conv.status = updates.status as any;
    if (updates.priority) conv.priority = updates.priority as any;
    const previousAssignee = conv.assignedToUserId;
    if (updates.assignedToUserId !== undefined) conv.assignedToUserId = updates.assignedToUserId;
    if (updates.tags) conv.customer.tags = updates.tags;
    if (updates.notes !== undefined) {
      conv.customer.notes = Array.isArray(updates.notes) ? updates.notes : updates.notes ? [updates.notes] : [];
    }
    if (updates.internalNotes !== undefined) conv.internalNotes = updates.internalNotes;
    if (updates.dueAt !== undefined) {
      conv.dueAt = updates.dueAt ? new Date(updates.dueAt) : null;
      conv.set('dueRemindedAt', null);
    }
    const previousFresh =
      Boolean(conv.replyingAt) && Date.now() - new Date(conv.replyingAt as Date).getTime() < 2 * 60 * 1000;
    const replyWarning =
      updates.presence &&
      previousFresh &&
      conv.replyingUserId &&
      conv.replyingUserId !== updates.presence.userId
        ? `${conv.replyingUserName || 'A teammate'} is already replying.`
        : conv.assignedToUserId && updates.presence && conv.assignedToUserId !== updates.presence.userId
          ? 'This thread is assigned to someone else.'
          : null;
    if (updates.presence && !replyWarning) {
      conv.replyingUserId = updates.presence.userId;
      conv.replyingUserName = updates.presence.name;
      conv.replyingAt = new Date();
    }

    await conv.save();
    if (!wasResolved && (conv.status === 'resolved' || conv.status === 'closed')) {
      // Solve linked Zendesk or Freshdesk tickets; never block the inbox on it.
      void import('../crm/crm.service')
        .then(({ crmService }) => crmService.onConversationResolved(organizationId, conv.workspaceId, conv._id.toString()))
        .catch(() => undefined);
    }
    if (conv.customer?.id && (updates.tags || updates.notes !== undefined)) {
      await upsertInboxContact({
        organizationId,
        workspaceId: conv.workspaceId,
        customerId: conv.customer.id,
        name: conv.customer.name,
        handle: conv.customer.handle,
        email: conv.customer.email || null,
        conversationId: conv._id.toString(),
        lastMessageAt: conv.lastMessageAt,
        tags: conv.customer.tags || [],
        notes: conv.customer.notes || [],
      }).catch(() => undefined);
    }
    if (updates.assignedToUserId && updates.assignedToUserId !== previousAssignee) {
      const assignee = await UserModel.findById(updates.assignedToUserId).lean();
      if (assignee?.email) {
        const inboxUrl = `${config.appUrl}/inbox`;
        void emailService
          .sendInboxAssignmentEmail(
            assignee.email,
            assignee.firstName || 'there',
            conv.customer?.name || 'Someone',
            conv.lastMessageText || '',
            inboxUrl
          )
          .catch(() => undefined);
      }
    }
    return {
      success: true,
      internalNotes: conv.internalNotes || '',
      dueAt: conv.dueAt ? conv.dueAt.toISOString() : null,
      assignedToUserId: conv.assignedToUserId,
      replyingUserId: conv.replyingUserId,
      replyingUserName: conv.replyingUserName,
      replyWarning,
    };
  }

  public async bulkUpdateConversations(
    organizationId: string,
    input: {
      ids: string[];
      status?: string;
      assignedToUserId?: string | null;
      dueAt?: string | null;
    }
  ) {
    const updated: string[] = [];
    const failed: Array<{ id: string; message: string }> = [];
    for (const id of input.ids) {
      try {
        await this.updateConversation(organizationId, id, {
          status: input.status,
          assignedToUserId: input.assignedToUserId,
          dueAt: input.dueAt,
        });
        updated.push(id);
      } catch (error) {
        failed.push({
          id,
          message: error instanceof Error && error.message ? error.message : 'This thread could not be updated.',
        });
      }
    }
    return { updated, failed };
  }

  public async draftReply(organizationId: string, workspaceId: string, userId: string, conversationId: string) {
    const conversation = await SocialConversationModel.findOne({
      _id: conversationId,
      organizationId,
      deletedAt: null,
    });
    if (!conversation) throw new NotFoundError('Conversation not found');
    const messages = await SocialMessageModel.find({
      organizationId,
      conversationId,
      deletedAt: null,
      isInternalNote: false,
    })
      .sort({ sentAt: -1 })
      .limit(12);
    const saved = workspaceId
      ? await CannedReplyModel.find({ organizationId, workspaceId, deletedAt: null }).limit(8)
      : [];
    const thread = messages
      .reverse()
      .map((message) => `${message.author?.name || 'Someone'}: ${message.content}`)
      .join('\n');
    const replies = saved.map((reply) => `${reply.title}: ${reply.content}`).join('\n');
    const prompt = [
      'Write one short public reply for this social conversation.',
      'Use a saved reply only when it fits. Return the reply text only.',
      `Thread:\n${thread || conversation.lastMessageText}`,
      replies ? `Saved replies:\n${replies}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    const result = await new AiService().generate(organizationId, userId, prompt, { maxTokens: 400 });
    return { text: String(result.content || '').trim() };
  }

  /** Three alternative AI replies (friendly / professional / brief) for a person to choose from. */
  public async suggestReplies(organizationId: string, workspaceId: string, userId: string, conversationId: string) {
    const conversation = await SocialConversationModel.findOne({ _id: conversationId, organizationId, deletedAt: null });
    if (!conversation) throw new NotFoundError('Conversation not found');
    const messages = await SocialMessageModel.find({ organizationId, conversationId, deletedAt: null, isInternalNote: false })
      .sort({ sentAt: -1 })
      .limit(12);
    const saved = workspaceId ? await CannedReplyModel.find({ organizationId, workspaceId, deletedAt: null }).limit(8) : [];
    const thread = messages
      .reverse()
      .map((message) => `${message.author?.name || 'Someone'}: ${message.content}`)
      .join('\n');
    const prompt = buildSuggestionPrompt({
      thread: thread || String(conversation.lastMessageText || ''),
      savedReplies: saved.map((reply) => `${reply.title}: ${reply.content}`),
    });
    const result = await new AiService().generate(organizationId, userId, prompt, { maxTokens: 700, temperature: 0.7 });
    return { suggestions: parseSuggestions(String(result.content || '')) };
  }

  public async setCommentHidden(organizationId: string, conversationId: string, hidden: boolean) {
    const conv = await SocialConversationModel.findOne({
      _id: conversationId,
      organizationId,
      deletedAt: null,
    });
    if (!conv) throw new NotFoundError('Conversation not found');
    const canHide =
      (conv.provider === 'facebook' || conv.provider === 'instagram') &&
      conv.providerConversationId.startsWith('comment:');
    if (!canHide) {
      throw new BadRequestError(`${conv.provider} does not accept hiding a comment from a normal app.`);
    }

    const account = await SocialProviderAccountModel.findOne({
      _id: conv.socialProviderAccountId,
      organizationId,
      deletedAt: null,
    });
    if (!account) throw new NotFoundError('Social account not found for this conversation');
    const credentialDoc = await SocialProviderCredentialModel.findOne({
      socialProviderAccountId: account._id.toString(),
      organizationId,
    });
    if (!credentialDoc) throw new BadRequestError('No credentials available to hide this comment');

    const commentId = conv.providerConversationId.slice('comment:'.length);
    const client = new MetaStudioClient(encryptionService.decrypt(credentialDoc.encryptedValue));
    await client.hideComment(commentId, hidden, conv.provider === 'instagram');

    conv.metadata = { ...(conv.metadata || {}), hidden };
    conv.markModified('metadata');
    await conv.save();
    return { hidden };
  }

  public async listCannedReplies(organizationId: string, workspaceId: string) {
    if (!workspaceId) {
      throw new BadRequestError('Workspace context is required');
    }
    const replies = await CannedReplyModel.find({
      organizationId,
      workspaceId,
      deletedAt: null,
    }).sort({ shortcut: 1 });

    return replies.map((r) => ({
      id: r._id.toString(),
      shortcut: r.shortcut,
      title: r.title,
      content: r.content,
    }));
  }

  public async createCannedReply(
    organizationId: string,
    workspaceId: string,
    userId: string,
    data: { shortcut: string; title: string; content: string }
  ) {
    if (!workspaceId) {
      throw new BadRequestError('Workspace context is required');
    }
    const reply = await CannedReplyModel.create({
      organizationId,
      workspaceId,
      shortcut: data.shortcut,
      title: data.title,
      content: data.content,
      createdBy: userId,
    });

    return {
      id: reply._id.toString(),
      shortcut: reply.shortcut,
      title: reply.title,
      content: reply.content,
    };
  }
}

export async function upsertInboxContact(input: {
  organizationId: string;
  workspaceId: string;
  customerId: string;
  name: string;
  handle: string;
  email?: string | null;
  conversationId: string;
  lastMessageAt: Date;
  tags?: string[];
  notes?: string[];
}) {
  const existing = await InboxContactModel.findOne({
    organizationId: input.organizationId,
    workspaceId: input.workspaceId,
    customerId: input.customerId,
  });
  if (!existing) {
    await InboxContactModel.create({
      organizationId: input.organizationId,
      workspaceId: input.workspaceId,
      customerId: input.customerId,
      name: input.name,
      handle: input.handle,
      email: input.email || null,
      company: null,
      stage: 'open',
      tags: input.tags || [],
      notes: input.notes || [],
      lastConversationId: input.conversationId,
      lastMessageAt: input.lastMessageAt,
    });
    return;
  }
  existing.name = input.name || existing.name;
  existing.handle = input.handle || existing.handle;
  if (input.email) existing.email = input.email;
  existing.lastConversationId = input.conversationId;
  existing.lastMessageAt = input.lastMessageAt;
  for (const tag of input.tags || []) {
    if (!existing.tags.includes(tag)) existing.tags.push(tag);
  }
  for (const note of input.notes || []) {
    if (!existing.notes.includes(note)) existing.notes.push(note);
  }
  existing.deletedAt = null;
  await existing.save();
}

async function upsertHubSpotContact(
  organizationId: string,
  workspaceId: string,
  email: string,
  name: string,
  company: string | null
) {
  const integration = await IntegrationModel.findOne({
    organizationId,
    workspaceId,
    integrationId: 'int-hubspot',
    enabled: true,
    deletedAt: null,
    credentialsEncrypted: { $nin: [null, ''] },
  });
  if (!integration?.credentialsEncrypted) return;
  const token = decryptIntegrationSecret(integration.credentialsEncrypted);
  const [firstName, ...rest] = name.split(' ').filter(Boolean);
  await fetch('https://api.hubapi.com/crm/v3/objects/contacts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        email,
        firstname: firstName || name,
        lastname: rest.join(' ') || undefined,
        company: company || undefined,
      },
    }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => undefined);
}
