import { SocialConversationModel } from '../../database/models/social-conversation.model';
import { UserModel } from '../../database/models/user.model';
import { emailService } from '../auth/email/email.service';
import { notifyUser, notifyWorkspaceMembers } from '../notifications/workspace-notify';
import { config } from '../../config/index';

export async function remindDueConversations() {
  const now = new Date();
  const conversations = await SocialConversationModel.find({
    status: { $in: ['open', 'pending'] },
    deletedAt: null,
    dueAt: { $ne: null, $lte: now },
    $or: [
      { dueRemindedAt: null },
      { dueRemindedAt: { $exists: false } },
      { $expr: { $lt: ['$dueRemindedAt', '$dueAt'] } },
    ],
  }).limit(50);

  let reminded = 0;
  for (const conversation of conversations) {
    const message = `${conversation.customer?.name || 'A conversation'} is due. ${conversation.lastMessageText || ''}`.trim();
    if (conversation.assignedToUserId) {
      await notifyUser({
        organizationId: conversation.organizationId,
        userId: conversation.assignedToUserId,
        category: 'inbox',
        title: 'Conversation is due',
        message,
        deepLink: '/inbox',
      });
      const assignee = await UserModel.findById(conversation.assignedToUserId).lean();
      if (assignee?.email) {
        await emailService
          .sendInboxAssignmentEmail(
            assignee.email,
            assignee.firstName || 'there',
            conversation.customer?.name || 'Someone',
            conversation.lastMessageText || '',
            `${config.appUrl}/inbox`
          )
          .catch(() => undefined);
      }
    } else {
      await notifyWorkspaceMembers({
        organizationId: conversation.organizationId,
        workspaceId: conversation.workspaceId,
        category: 'inbox',
        title: 'Conversation is due',
        message,
        deepLink: '/inbox',
      });
    }
    conversation.set('dueRemindedAt', now);
    conversation.status = 'open';
    await conversation.save();
    reminded += 1;
  }
  return { reminded };
}
