import { SocialConversationModel } from '../../database/models/social-conversation.model';
import { SocialMessageModel } from '../../database/models/social-message.model';
import { CannedReplyModel } from '../../database/models/canned-reply.model';
import { SocialProviderAccountModel } from '../../database/models/social-provider-account.model';
import { SocialProviderCredentialModel } from '../../database/models/social-provider-credential.model';
import { NotFoundError } from '../../common/errors';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { encryptionService } from '../../common/services/encryption.service';
import { providerRegistry } from '../social/provider-registry.service';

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

    return conversations.map((c) => ({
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
      unreadCount: c.unreadCount,
    }));
  }

  public async getMessages(organizationId: string, conversationId: string) {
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
    data: { content: string; isInternalNote?: boolean }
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

      const credentialDoc = await SocialProviderCredentialModel.findOne({
        socialProviderAccountId: account._id.toString(),
        organizationId,
      });
      if (!credentialDoc) {
        throw new BadRequestError('No credentials available to send this reply');
      }

      const adapter = providerRegistry.get(conv.provider as any);
      if (!adapter.sendReply) {
        throw new BadRequestError(`Live inbox replies are not implemented for ${conv.provider}`);
      }

      const reply = await adapter.sendReply({
        credentials: {
          accessToken: encryptionService.decrypt(credentialDoc.encryptedValue),
          credentialType: credentialDoc.credentialType,
        },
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
      conv.unreadCount = 0;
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
    updates: { status?: string; priority?: string; assignedToUserId?: string | null; tags?: string[] }
  ) {
    const conv = await SocialConversationModel.findOne({
      _id: conversationId,
      organizationId,
      deletedAt: null,
    });

    if (!conv) throw new NotFoundError('Conversation not found');

    if (updates.status) conv.status = updates.status as any;
    if (updates.priority) conv.priority = updates.priority as any;
    if (updates.assignedToUserId !== undefined) conv.assignedToUserId = updates.assignedToUserId;
    if (updates.tags) conv.customer.tags = updates.tags;

    await conv.save();
    return { success: true };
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
