import { SocialConversationModel } from '@voxera/db/models/social-conversation.model';
import { notifyUser, notifyWorkspaceMembers } from '../notifications/workspace-notify';
import { enqueueAutomations } from '../automations/automation-runner';
import { getInboxSettings, sendAutomatedReply } from './automated-reply';
import { logger } from '../../common/utils/logger';
import { isPublicComment, isWithinBusinessHours, slaMinutes } from './rules';
import { handleChatbot } from './chatbot.service';

const AWAY_REPEAT_MS = 12 * 3_600_000;
/**
 * Runs for every new customer message, from webhooks and polling alike:
 * starts the reply-time timer, sends the away message outside opening hours,
 * and hands the message to the workspace's automation rules.
 */
export async function onIncomingMessage(input: { organizationId: string; workspaceId: string; conversationId: string; text: string; provider: string; sentiment?: string }) {
  const conv = await SocialConversationModel.findOne({ _id: input.conversationId, organizationId: input.organizationId, deletedAt: null });
  if (!conv) return;
  const settings = await getInboxSettings(input.organizationId, input.workspaceId);
  const now = new Date();

  // Reply-time target: starts at the first unanswered direct message, not each new one. Public
  // comments don't get one: busy pages get far more than anyone answers, and it would flood alerts.
  if (settings.sla.enabled && !conv.slaDueAt && !isPublicComment(conv.providerConversationId)) {
    conv.slaDueAt = new Date(now.getTime() + slaMinutes(settings.sla, conv.priority) * 60_000);
    conv.slaBreachedAt = null;
    await SocialConversationModel.updateOne({ _id: conv._id }, { slaDueAt: conv.slaDueAt, slaBreachedAt: null });
  }

  // A chatbot flow answers first; when it handles the message, no away message or rule also replies.
  const handledByBot = await handleChatbot(input).catch((err) => {
    logger.warn({ err, conversationId: input.conversationId }, 'Chatbot failed; falling back to rules');
    return false;
  });
  if (handledByBot) return;

  const away =
    settings.away.enabled &&
    settings.away.text.trim() &&
    !isPublicComment(conv.providerConversationId) &&
    !isWithinBusinessHours(settings.businessHours, settings.timezone, now) &&
    (!conv.awayRepliedAt || now.getTime() - new Date(conv.awayRepliedAt).getTime() > AWAY_REPEAT_MS);
  if (away) {
    try {
      await sendAutomatedReply(input.organizationId, input.workspaceId, input.conversationId, settings.away.text);
      await SocialConversationModel.updateOne({ _id: conv._id }, { awayRepliedAt: now });
    } catch (err) {
      logger.warn({ err, conversationId: input.conversationId }, 'Away message could not be sent');
    }
  }

  await enqueueAutomations({
    trigger: 'inbox.message_received',
    organizationId: input.organizationId,
    workspaceId: input.workspaceId,
    text: input.text,
    provider: input.provider,
    conversationId: input.conversationId,
    ...(input.sentiment ? { sentiment: input.sentiment } : {}),
  }).catch(() => undefined);
}

/** Alerts the assignee (or the whole workspace) once per conversation when a reply-time target is missed. */
export async function checkSlaBreaches(now = new Date()) {
  const due = await SocialConversationModel.find({ slaDueAt: { $lte: now }, slaBreachedAt: null, status: { $in: ['open', 'pending'] }, deletedAt: null })
    .limit(200)
    .lean();
  for (const conv of due) {
    const claimed = await SocialConversationModel.updateOne({ _id: conv._id, slaBreachedAt: null }, { slaBreachedAt: now });
    if (!claimed.modifiedCount) continue;
    const late = Math.round((now.getTime() - new Date(conv.slaDueAt!).getTime()) / 60_000);
    const alert = {
      organizationId: conv.organizationId,
      category: 'inbox' as const,
      title: `Reply overdue: ${conv.customer?.name || 'customer'} on ${conv.provider}`,
      message: `${String(conv.lastMessageText || '').slice(0, 140)}${late > 0 ? ` · ${late} min past target` : ''}`,
      deepLink: `/inbox/${conv._id}`,
      metadata: { conversationId: String(conv._id), workspaceId: conv.workspaceId },
    };
    if (conv.assignedToUserId) await notifyUser({ ...alert, userId: conv.assignedToUserId }).catch(() => undefined);
    else await notifyWorkspaceMembers({ ...alert, workspaceId: conv.workspaceId }).catch(() => undefined);
  }
  return { breached: due.length };
}
