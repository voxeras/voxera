import { AutomationRuleModel } from '@voxera/db/models/automation-rule.model';
import { AutomationRunModel } from '@voxera/db/models/automation-run.model';
import { SocialConversationModel } from '@voxera/db/models/social-conversation.model';
import { notifyUser, notifyWorkspaceMembers } from '../notifications/workspace-notify';
import { enqueueJob } from '../../common/services/job-queue';
import { QUEUE_NAMES } from '@voxera/constants';
import { actionAiAnswer, actionAssignRoundRobin, actionSendReply, classifyIntent } from '../inbox-automation/actions';

export interface AutomationEvent {
  trigger:
    | 'publication.completed'
    | 'publication.failed'
    | 'approval.approved'
    | 'approval.rejected'
    | 'inbox.message_received'
    | 'listening.alert_triggered'
    | 'social.account_expired';
  organizationId: string;
  workspaceId: string;
  text?: string;
  provider?: string;
  title?: string;
  sentiment?: string;
  /** Filled in only when a rule needs it (one AI call per message). */
  intent?: string;
  conversationId?: string;
}

const TIMEOUT_MS = 8000;

function readField(event: AutomationEvent, field: string): unknown {
  const record = event as unknown as Record<string, unknown>;
  return record[field];
}

function conditionMatches(
  event: AutomationEvent,
  condition: { field: string; operator: string; value: unknown }
) {
  const actual = readField(event, condition.field);
  const expected = condition.value;
  if (condition.operator === 'equals') return String(actual ?? '') === String(expected ?? '');
  if (condition.operator === 'contains') {
    return String(actual ?? '').toLowerCase().includes(String(expected ?? '').toLowerCase());
  }
  if (condition.operator === 'greater_than') return Number(actual) > Number(expected);
  if (condition.operator === 'less_than') return Number(actual) < Number(expected);
  if (condition.operator === 'matches_intent') {
    return String(actual ?? '').toLowerCase() === String(expected ?? '').toLowerCase();
  }
  if (condition.operator === 'matches_sentiment') {
    return String(actual ?? '').toLowerCase() === String(expected ?? '').toLowerCase();
  }
  return false;
}

async function runAction(event: AutomationEvent, action: { id?: string; type: string; config?: Record<string, unknown> }, ruleId = 'rule') {
  const config = action.config || {};
  const ruleKey = `${ruleId}_${action.id || action.type}`;
  if (action.type === 'send_reply') {
    await actionSendReply(event, config, ruleKey);
    return;
  }
  if (action.type === 'assign_round_robin') {
    await actionAssignRoundRobin(event, config);
    return;
  }
  if (action.type === 'ai_answer') {
    await actionAiAnswer(event, config, ruleKey);
    return;
  }
  if (action.type === 'send_notification') {
    const title = String(config.title || 'Automation');
    const message = String(config.message || event.text || event.title || 'An automation ran.');
    const userId = typeof config.userId === 'string' ? config.userId : '';
    const deepLink =
      event.trigger === 'social.account_expired' ? '/social' : event.conversationId ? '/inbox' : '/home';
    if (userId) {
      await notifyUser({
        organizationId: event.organizationId,
        userId,
        category: 'automation',
        title,
        message,
        deepLink,
      });
      return;
    }
    await notifyWorkspaceMembers({
      organizationId: event.organizationId,
      workspaceId: event.workspaceId,
      category: 'automation',
      title,
      message,
      deepLink,
    });
    return;
  }

  if (action.type === 'assign_conversation' || action.type === 'change_priority' || action.type === 'add_tag') {
    if (!event.conversationId) throw new Error('This action needs a conversation');
    const conversation = await SocialConversationModel.findOne({
      _id: event.conversationId,
      organizationId: event.organizationId,
      deletedAt: null,
    });
    if (!conversation) throw new Error('Conversation not found');
    if (action.type === 'assign_conversation') {
      const userId = String(config.userId || config.assignedToUserId || '');
      if (!userId) throw new Error('Assign needs a user');
      conversation.assignedToUserId = userId;
    }
    if (action.type === 'change_priority') {
      const priority = String(config.priority || config.value || '');
      if (!['low', 'normal', 'high', 'urgent'].includes(priority)) throw new Error('Priority is not valid');
      conversation.priority = priority as 'low' | 'normal' | 'high' | 'urgent';
    }
    if (action.type === 'add_tag') {
      const tag = String(config.tag || config.value || '').trim();
      if (!tag) throw new Error('Tag is empty');
      const tags = conversation.customer?.tags || [];
      if (!tags.includes(tag)) tags.push(tag);
      conversation.customer.tags = tags;
      conversation.markModified('customer');
    }
    await conversation.save();
    return;
  }

  if (action.type === 'call_webhook') {
    const url = String(config.url || '');
    if (!/^https?:\/\//.test(url)) throw new Error('Webhook URL is missing');
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trigger: event.trigger, text: event.text, provider: event.provider, title: event.title }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Webhook returned ${response.status}`);
  }
}

export async function enqueueAutomations(event: AutomationEvent) {
  if (!event.workspaceId) return;
  await enqueueJob(QUEUE_NAMES.AUTOMATIONS, event, 'execute-automation');
}

export async function runAutomations(event: AutomationEvent) {
  if (!event.workspaceId) return;
  const rules = await AutomationRuleModel.find({
    organizationId: event.organizationId,
    workspaceId: event.workspaceId,
    enabled: true,
    'trigger.type': event.trigger,
    deletedAt: null,
  });

  // Work out the intent once, and only if some rule asks for it.
  if (!event.intent && event.text && rules.some((r) => (r.conditions || []).some((c) => c.operator === 'matches_intent'))) {
    try {
      event.intent = await classifyIntent(event.organizationId, event.text);
    } catch {
      event.intent = 'other';
    }
  }

  for (const rule of rules) {
    const started = Date.now();
    const conditions = rule.conditions || [];
    if (!conditions.every((condition) => conditionMatches(event, condition))) continue;
    const actions = rule.actions || [];
    let stepsExecuted = 0;
    let error: string | null = null;
    for (const action of actions) {
      try {
        await runAction(event, action, rule._id.toString());
        stepsExecuted += 1;
      } catch (err) {
        error = err instanceof Error ? err.message : 'Action failed';
        break;
      }
    }
    await AutomationRunModel.create({
      organizationId: event.organizationId,
      workspaceId: event.workspaceId,
      automationRuleId: rule._id.toString(),
      triggerEvent: event.trigger,
      status: error ? 'failed' : 'succeeded',
      stepsExecuted,
      totalSteps: actions.length,
      durationMs: Date.now() - started,
      error,
    });
    rule.stats = {
      runsCount: (rule.stats?.runsCount || 0) + 1,
      successRate: error ? rule.stats?.successRate || 0 : 100,
      lastRunAt: new Date(),
    };
    rule.markModified('stats');
    await rule.save();
  }
}
