import { SocialConversationModel } from '@voxera/db/models/social-conversation.model';
import { SocialMessageModel } from '@voxera/db/models/social-message.model';
import { WorkspaceMembershipModel } from '@voxera/db/models/workspace-membership.model';
import { KnowledgeArticleModel } from '@voxera/db/models/knowledge-article.model';
import { WorkspaceModel } from '@voxera/db/models/workspace.model';
import { AiService } from '../ai/ai.service';
import { InboxService } from '../inbox/inbox.service';
import { notifyWorkspaceMembers } from '../notifications/workspace-notify';
import { AUTOMATION_ACTOR, sendAutomatedReply } from './automated-reply';
import { buildIntentPrompt, buildKnowledgeAnswerPrompt, isPublicComment, parseIntent, parseKnowledgeAnswer, type Intent } from './rules';

/** One automated reply per rule per conversation per day, so a chatty customer isn't spammed. */
export const AUTO_REPLY_COOLDOWN_MS = 24 * 3_600_000;
const AI_USER = 'automation';

export async function classifyIntent(organizationId: string, text: string): Promise<Intent> {
  if (!text.trim()) return 'other';
  const result = await new AiService().generate(organizationId, AI_USER, buildIntentPrompt(text), { maxTokens: 30, temperature: 0 });
  return parseIntent(String(result.content || ''));
}

async function loadConversation(organizationId: string, conversationId?: string) {
  if (!conversationId) throw new Error('This action needs a conversation');
  const conv = await SocialConversationModel.findOne({ _id: conversationId, organizationId, deletedAt: null });
  if (!conv) throw new Error('Conversation not found');
  return conv;
}

function cooledDown(conv: { metadata?: unknown }, ruleKey: string, now = Date.now()) {
  const last = ((conv.metadata || {}) as Record<string, any>).autoReplies?.[ruleKey];
  return !last || now - new Date(last).getTime() > AUTO_REPLY_COOLDOWN_MS;
}

async function markReplied(conversationId: string, ruleKey: string) {
  await SocialConversationModel.updateOne({ _id: conversationId }, { $set: { [`metadata.autoReplies.${ruleKey}`]: new Date().toISOString() } });
}

/** Fixed auto-reply. Direct messages only unless the rule allows public comments. */
export async function actionSendReply(event: { organizationId: string; workspaceId: string; conversationId?: string }, config: Record<string, unknown>, ruleKey: string) {
  const text = String(config.text || '').trim();
  if (!text) throw new Error('Auto-reply text is empty');
  const conv = await loadConversation(event.organizationId, event.conversationId);
  if (isPublicComment(conv.providerConversationId) && config.allowComments !== true) return 'skipped: public comment';
  if (!cooledDown(conv, ruleKey)) return 'skipped: already replied today';
  await sendAutomatedReply(event.organizationId, event.workspaceId, String(conv._id), text);
  await markReplied(String(conv._id), ruleKey);
  return 'sent';
}

/**
 * Assigns to whoever in the pool has the fewest open conversations in this workspace.
 * Only active workspace members are eligible, so removed staff never receive work.
 */
export async function actionAssignRoundRobin(event: { organizationId: string; workspaceId: string; conversationId?: string }, config: Record<string, unknown>) {
  const conv = await loadConversation(event.organizationId, event.conversationId);
  if (conv.assignedToUserId) return 'skipped: already assigned';
  const pool = Array.isArray(config.userIds) ? config.userIds.map(String).filter(Boolean) : [];
  if (!pool.length) throw new Error('Round-robin needs at least one team member');
  const members = await WorkspaceMembershipModel.find({ workspaceId: event.workspaceId, userId: { $in: pool } }).select('userId').lean();
  const eligible = pool.filter((id) => members.some((m) => m.userId === id));
  if (!eligible.length) throw new Error('None of the chosen team members are in this workspace');
  const load = await SocialConversationModel.aggregate<{ _id: string; count: number }>([
    { $match: { organizationId: event.organizationId, workspaceId: event.workspaceId, assignedToUserId: { $in: eligible }, status: { $in: ['open', 'pending'] }, deletedAt: null } },
    { $group: { _id: '$assignedToUserId', count: { $sum: 1 } } },
  ]);
  const counts = new Map(load.map((l) => [l._id, l.count]));
  // Fewest open first; ties go to the order the rule lists people in.
  const chosen = [...eligible].sort((a, b) => (counts.get(a) || 0) - (counts.get(b) || 0))[0]!;
  await SocialConversationModel.updateOne({ _id: conv._id, assignedToUserId: null }, { assignedToUserId: chosen });
  return `assigned ${chosen}`;
}

/**
 * Answers from the knowledge base. "draft" (default) leaves an internal note for a person to
 * send; "send" replies only when the knowledge base clearly answers, otherwise hands off.
 */
export async function actionAiAnswer(event: { organizationId: string; workspaceId: string; conversationId?: string }, config: Record<string, unknown>, ruleKey: string) {
  const conv = await loadConversation(event.organizationId, event.conversationId);
  const articles = await KnowledgeArticleModel.find({ workspaceId: event.workspaceId, enabled: true }).select('title body').limit(40).lean();
  if (!articles.length) throw new Error('Add knowledge base articles before using AI answers');
  const messages = await SocialMessageModel.find({ organizationId: event.organizationId, conversationId: String(conv._id), isInternalNote: false }).sort({ sentAt: -1 }).limit(10).lean();
  const thread = messages
    .reverse()
    .map((m) => `${m.direction === 'incoming' ? 'Customer' : 'Brand'}: ${m.content}`)
    .join('\n');
  const workspace = await WorkspaceModel.findById(event.workspaceId).select('name').lean();
  const result = await new AiService().generate(event.organizationId, AI_USER, buildKnowledgeAnswerPrompt({ business: workspace?.name || 'the business', articles, thread }), {
    maxTokens: 500,
    temperature: 0.2,
  });
  const answer = parseKnowledgeAnswer(String(result.content || ''));
  const mode = config.mode === 'send' ? 'send' : 'draft';

  if (!answer.answerable || !answer.reply) {
    // Human handoff: flag it and tell the team.
    await SocialConversationModel.updateOne({ _id: conv._id }, { $addToSet: { 'customer.tags': 'needs-human' } });
    await notifyWorkspaceMembers({
      organizationId: event.organizationId,
      workspaceId: event.workspaceId,
      category: 'inbox',
      title: 'A customer needs a person',
      message: `The knowledge base didn’t cover: ${String(conv.lastMessageText || '').slice(0, 140)}`,
      deepLink: `/inbox/${conv._id}`,
      metadata: { conversationId: String(conv._id) },
    }).catch(() => undefined);
    return 'handed off';
  }

  const canSend = mode === 'send' && (!isPublicComment(conv.providerConversationId) || config.allowComments === true) && cooledDown(conv, ruleKey);
  if (canSend) {
    await sendAutomatedReply(event.organizationId, event.workspaceId, String(conv._id), answer.reply);
    await markReplied(String(conv._id), ruleKey);
    return 'sent';
  }
  await new InboxService().sendMessage(event.organizationId, event.workspaceId, String(conv._id), AUTOMATION_ACTOR, { content: `AI draft from the knowledge base (not sent):\n\n${answer.reply}`, isInternalNote: true });
  return 'drafted';
}
