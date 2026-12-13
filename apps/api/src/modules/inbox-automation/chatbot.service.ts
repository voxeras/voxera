import { ChatbotFlowModel, type IChatbotFlowDocument } from '@voxera/db/models/chatbot-flow.model';
import { SocialConversationModel, type SocialConversationDocument } from '@voxera/db/models/social-conversation.model';
import { SocialMessageModel } from '@voxera/db/models/social-message.model';
import { InboxContactModel } from '@voxera/db/models/inbox-contact.model';
import { notifyUser, notifyWorkspaceMembers } from '../notifications/workspace-notify';
import { logger } from '../../common/utils/logger';
import { InboxService } from '../inbox/inbox.service';
import { AUTOMATION_ACTOR, sendAutomatedReply } from './automated-reply';
import { classifyIntent } from './actions';
import { isPublicComment } from './rules';
import { advance, startState, triggers, type ChatbotState, type EngineContext } from './chatbot-engine';

/** After a hand-off, don't restart a flow for a day: the team is handling it. */
const HANDOFF_QUIET_MS = 24 * 3_600_000;
const FIELD_LABEL: Record<string, string> = { email: 'Email', phone: 'Phone', name: 'Name', order: 'Order', text: 'Details', intent: 'Intent' };

type Conversation = SocialConversationDocument;

function stateOf(conv: { metadata?: unknown }): ChatbotState | null {
  return (((conv.metadata || {}) as Record<string, unknown>).chatbot as ChatbotState | undefined) || null;
}

async function saveState(conversationId: unknown, state: ChatbotState) {
  await SocialConversationModel.updateOne({ _id: String(conversationId) }, { $set: { 'metadata.chatbot': state } });
}

function context(organizationId: string, workspaceId: string, conv: Conversation | null, flow: { timeoutMinutes: number }): EngineContext {
  return {
    timeoutMinutes: flow.timeoutMinutes,
    classify: (text) => classifyIntent(organizationId, text),
    lookupContact: async (vars) => {
      const or: Record<string, unknown>[] = [];
      if (vars.email) or.push({ email: vars.email });
      if (conv?.customer?.id) or.push({ customerId: conv.customer.id });
      if (!or.length) return null;
      const contact = await InboxContactModel.findOne({ organizationId, workspaceId, deletedAt: null, $or: or }).lean();
      return contact ? { name: contact.name, email: contact.email } : null;
    },
  };
}

/** What the bot learned, as an internal note so the person taking over doesn't have to ask again. */
export function handoffNote(flowName: string, state: ChatbotState) {
  const details = Object.entries(state.vars)
    .filter(([k, v]) => v && k !== 'lastMessage')
    .map(([k, v]) => `${FIELD_LABEL[k] || k}: ${v}`);
  return [`Chatbot "${flowName}" handed this conversation to the team.`, state.handoffReason ? `Reason: ${state.handoffReason}` : null, ...details].filter(Boolean).join('\n');
}

async function handOff(conv: Conversation, flow: Pick<IChatbotFlowDocument, 'name'>, state: ChatbotState) {
  const organizationId = conv.organizationId;
  const workspaceId = conv.workspaceId;
  await new InboxService()
    .sendMessage(organizationId, workspaceId, String(conv._id), AUTOMATION_ACTOR, { content: handoffNote(flow.name, state), isInternalNote: true }, { automated: true })
    .catch((err) => logger.warn({ err, conversationId: String(conv._id) }, 'Chatbot hand-off note failed'));
  const update: Record<string, unknown> = {};
  if (state.tag) update.$addToSet = { 'customer.tags': state.tag };
  if (Object.keys(update).length) await SocialConversationModel.updateOne({ _id: conv._id }, update);
  const alert = {
    organizationId,
    category: 'inbox' as const,
    title: `Chatbot handed over: ${conv.customer?.name || 'customer'} on ${conv.provider}`,
    message: state.handoffReason || 'Over to you.',
    deepLink: `/inbox/${conv._id}`,
    metadata: { conversationId: String(conv._id), workspaceId },
  };
  if (conv.assignedToUserId) await notifyUser({ ...alert, userId: conv.assignedToUserId }).catch(() => undefined);
  else await notifyWorkspaceMembers({ ...alert, workspaceId }).catch(() => undefined);
}

/** Networks whose DMs show tappable quick replies. */
export const QUICK_REPLY_PROVIDERS = new Set(['facebook', 'instagram']);

async function send(conv: Conversation, replies: string[], quickReplies?: string[]) {
  if (!replies.length) return;
  // One message per turn: a single automated footer, and no burst of notifications for the customer.
  await sendAutomatedReply(conv.organizationId, conv.workspaceId, String(conv._id), replies.join('\n\n'), quickReplies);
}

/**
 * Runs before the single-step rules. Returns true when a chatbot handled the message, so the
 * away message and rules don't also answer it.
 */
export async function handleChatbot(input: { organizationId: string; workspaceId: string; conversationId: string; text: string; provider: string }) {
  const conv = await SocialConversationModel.findOne({ _id: input.conversationId, organizationId: input.organizationId, deletedAt: null });
  if (!conv || isPublicComment(conv.providerConversationId)) return false;
  const now = new Date();
  const current = stateOf(conv);

  if (current?.status === 'active') {
    const flow = await ChatbotFlowModel.findOne({ _id: current.flowId, workspaceId: input.workspaceId }).lean();
    if (!flow || !flow.enabled) {
      await saveState(conv._id, { ...current, status: 'handoff', stepId: null, expiresAt: null, handoffReason: 'The chatbot was turned off', lastAt: now.toISOString() });
      return false;
    }
    if (current.expiresAt && new Date(current.expiresAt) < now) {
      await saveState(conv._id, { ...current, status: 'timeout', stepId: null, expiresAt: null, lastAt: now.toISOString() });
      return false;
    }
    const result = await advance(flow, current, input.text, { ...context(input.organizationId, input.workspaceId, conv, flow), now, buttons: QUICK_REPLY_PROVIDERS.has(conv.provider) });
    await send(conv, result.replies, result.quickReplies);
    await saveState(conv._id, result.state);
    if (result.state.status === 'handoff') await handOff(conv, flow, result.state);
    return true;
  }

  if (current?.status === 'handoff' && now.getTime() - new Date(current.lastAt).getTime() < HANDOFF_QUIET_MS) return false;

  const flows = await ChatbotFlowModel.find({ workspaceId: input.workspaceId, enabled: true }).sort({ createdAt: 1 }).limit(20).lean();
  if (!flows.length) return false;
  const answered = await SocialMessageModel.countDocuments({ conversationId: String(conv._id), direction: 'outgoing', isInternalNote: false });
  const flow = flows.find((f) => triggers(f.trigger, { text: input.text, provider: input.provider, isNewConversation: answered === 0 }));
  if (!flow) return false;

  const initial = startState(String(flow._id), now);
  initial.vars.lastMessage = input.text;
  const result = await advance(flow, initial, null, { ...context(input.organizationId, input.workspaceId, conv, flow), now, buttons: QUICK_REPLY_PROVIDERS.has(conv.provider) });
  try {
    await send(conv, result.replies, result.quickReplies);
  } catch (err) {
    logger.warn({ err, conversationId: input.conversationId }, 'Chatbot could not reply');
    return false;
  }
  await saveState(conv._id, result.state);
  if (result.state.status === 'handoff') await handOff(conv, flow, result.state);
  return true;
}

/** A teammate replied: the bot steps back for good in this conversation. */
export async function stopChatbotForHuman(conversationId: string) {
  await SocialConversationModel.updateOne(
    { _id: conversationId, 'metadata.chatbot.status': 'active' },
    { $set: { 'metadata.chatbot.status': 'handoff', 'metadata.chatbot.stepId': null, 'metadata.chatbot.expiresAt': null, 'metadata.chatbot.handoffReason': 'A teammate replied' } }
  );
}

/** Customers who stopped answering mid-flow go to the team. Runs with the reply-time check. */
export async function checkChatbotTimeouts(now = new Date()) {
  const stale = await SocialConversationModel.find({ 'metadata.chatbot.status': 'active', 'metadata.chatbot.expiresAt': { $lt: now.toISOString() }, deletedAt: null }).limit(200);
  let handed = 0;
  for (const conv of stale) {
    const state = stateOf(conv)!;
    const claimed = await SocialConversationModel.updateOne(
      { _id: conv._id, 'metadata.chatbot.status': 'active' },
      { $set: { 'metadata.chatbot.status': 'timeout', 'metadata.chatbot.stepId': null, 'metadata.chatbot.expiresAt': null } }
    );
    if (!claimed.modifiedCount) continue;
    const flow = await ChatbotFlowModel.findById(state.flowId).select('name').lean();
    await handOff(conv, { name: flow?.name || 'Chatbot' }, { ...state, status: 'timeout', handoffReason: 'The customer stopped answering the chatbot' });
    handed++;
  }
  return { handed };
}

/** Runs a flow against typed messages without sending anything, for the builder's preview. */
export async function simulateFlow(organizationId: string, workspaceId: string, flow: Pick<IChatbotFlowDocument, 'steps' | 'startStepId' | 'timeoutMinutes'>, messages: string[], buttons = false) {
  const transcript: Array<{ from: 'customer' | 'bot'; text: string; quickReplies?: string[] }> = [];
  const ctx = { ...context(organizationId, workspaceId, null, flow), buttons };
  let state = startState('preview');
  for (const [i, message] of messages.entries()) {
    transcript.push({ from: 'customer', text: message });
    let result;
    if (i === 0) {
      state.vars.lastMessage = message;
      result = await advance(flow, state, null, ctx);
    } else if (state.status === 'active') {
      result = await advance(flow, state, message, ctx);
    } else break;
    state = result.state;
    result.replies.forEach((r, j) => transcript.push({ from: 'bot', text: r, ...(j === result.replies.length - 1 && result.quickReplies ? { quickReplies: result.quickReplies } : {}) }));
  }
  return { transcript, status: state.status, vars: Object.fromEntries(Object.entries(state.vars).filter(([k]) => k !== 'lastMessage')), handoffReason: state.handoffReason || null };
}
