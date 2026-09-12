import { SocialConversationModel } from '../../database/models/social-conversation.model';
import { SocialMessageModel } from '../../database/models/social-message.model';
import { CannedReplyModel } from '../../database/models/canned-reply.model';
import { WorkspaceModel } from '../../database/models/workspace.model';
import { NotFoundError } from '../../common/errors';

export class InboxService {
  public async listConversations(
    organizationId: string,
    workspaceId: string,
    filters?: { status?: string; priority?: string; provider?: string; search?: string }
  ) {
    if (!workspaceId) {
      const defaultWs = await WorkspaceModel.findOne({ organizationId, deletedAt: null });
      if (defaultWs) workspaceId = defaultWs._id.toString();
    }
    const query: any = { organizationId, deletedAt: null };
    if (workspaceId) query.workspaceId = workspaceId;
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
    const conv = await SocialConversationModel.findOne({
      _id: conversationId,
      organizationId,
      deletedAt: null,
    });

    if (!conv) throw new NotFoundError('Conversation not found');

    const msg = await SocialMessageModel.create({
      organizationId,
      workspaceId,
      conversationId,
      provider: conv.provider,
      providerMessageId: `msg-${Date.now()}`,
      direction: 'outgoing',
      author: {
        id: actor.id,
        name: actor.name,
        isAgent: true,
      },
      content: data.content,
      isInternalNote: Boolean(data.isInternalNote),
      sentAt: new Date(),
      deliveryStatus: 'delivered',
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
