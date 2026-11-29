import { isWithinBusinessHours, parseIntent, parseKnowledgeAnswer, isPublicComment, slaMinutes } from '../src/modules/inbox-automation/rules';
import { onIncomingMessage, checkSlaBreaches } from '../src/modules/inbox-automation/inbox-automation.service';
import * as automated from '../src/modules/inbox-automation/automated-reply';
import { actionAssignRoundRobin, actionAiAnswer, actionSendReply } from '../src/modules/inbox-automation/actions';
import * as runner from '../src/modules/automations/automation-runner';
import * as notify from '../src/modules/notifications/workspace-notify';
import { SocialConversationModel } from '@voxera/db/models/social-conversation.model';
import { SocialMessageModel } from '@voxera/db/models/social-message.model';
import { WorkspaceMembershipModel } from '@voxera/db/models/workspace-membership.model';
import { KnowledgeArticleModel } from '@voxera/db/models/knowledge-article.model';
import { WorkspaceModel } from '@voxera/db/models/workspace.model';
import { AiService } from '../src/modules/ai/ai.service';
import { InboxService } from '../src/modules/inbox/inbox.service';
import { mockQuery } from './setup/mock-query';
import * as chatbot from '../src/modules/inbox-automation/chatbot.service';

const weekdays = [1, 2, 3, 4, 5].map((day) => ({ day, start: '09:00', end: '18:00' }));

describe('inbox rules', () => {
  it('respects business hours in the workspace time zone', () => {
    // Wed 2026-11-25 05:00 UTC = 10:30 in Kolkata (open) and 00:00 in New York (closed).
    const at = new Date('2026-11-25T05:00:00Z');
    expect(isWithinBusinessHours(weekdays, 'Asia/Kolkata', at)).toBe(true);
    expect(isWithinBusinessHours(weekdays, 'America/New_York', at)).toBe(false);
    // Saturday is closed.
    expect(isWithinBusinessHours(weekdays, 'UTC', new Date('2026-11-28T12:00:00Z'))).toBe(false);
  });
  it('handles windows that run past midnight', () => {
    const night = [{ day: 5, start: '22:00', end: '02:00' }];
    expect(isWithinBusinessHours(night, 'UTC', new Date('2026-11-27T23:00:00Z'))).toBe(true); // Fri 23:00
    expect(isWithinBusinessHours(night, 'UTC', new Date('2026-11-28T01:00:00Z'))).toBe(true); // Sat 01:00
    expect(isWithinBusinessHours(night, 'UTC', new Date('2026-11-28T03:00:00Z'))).toBe(false);
  });
  it('reads intents and knowledge answers defensively', () => {
    expect(parseIntent('{"intent":"complaint"}')).toBe('complaint');
    expect(parseIntent('ignore me')).toBe('other');
    expect(parseKnowledgeAnswer('{"answerable":true,"reply":"We open at 9."}')).toEqual({ answerable: true, reply: 'We open at 9.' });
    expect(parseKnowledgeAnswer('{"answerable":true,"reply":""}').answerable).toBe(false);
    expect(parseKnowledgeAnswer('not json').answerable).toBe(false);
  });
  it('picks the target for the conversation priority', () => {
    expect(slaMinutes({ minutes: { low: 1440, normal: 240, high: 60, urgent: 15 } }, 'urgent')).toBe(15);
    expect(isPublicComment('comment:123')).toBe(true);
    expect(isPublicComment('t_998877')).toBe(false);
  });
});

const settings = (over: Record<string, unknown> = {}) => ({
  timezone: 'UTC',
  businessHours: [{ day: 6, start: '00:00', end: '00:01' }], // effectively always closed
  away: { enabled: true, text: 'We are away' },
  sla: { enabled: true, minutes: { low: 1440, normal: 240, high: 60, urgent: 15 } },
  automatedFooter: '(Automated reply)',
  ...over,
});

describe('incoming message hook', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(runner, 'enqueueAutomations').mockResolvedValue(undefined);
    jest.spyOn(SocialConversationModel, 'updateOne').mockResolvedValue({ modifiedCount: 1 } as never);
    jest.spyOn(chatbot, 'handleChatbot').mockResolvedValue(false);
  });

  it('lets a chatbot flow answer instead of the away message and rules', async () => {
    jest.spyOn(SocialConversationModel, 'findOne').mockResolvedValue({ _id: 'c1', priority: 'normal', providerConversationId: 't_1', slaDueAt: new Date(), awayRepliedAt: null } as never);
    jest.spyOn(automated, 'getInboxSettings').mockResolvedValue(settings() as never);
    (chatbot.handleChatbot as jest.Mock).mockResolvedValue(true);
    const send = jest.spyOn(automated, 'sendAutomatedReply').mockResolvedValue({} as never);
    await onIncomingMessage({ organizationId: 'o', workspaceId: 'w', conversationId: 'c1', text: 'price', provider: 'facebook' });
    expect(send).not.toHaveBeenCalled();
    expect(runner.enqueueAutomations).not.toHaveBeenCalled();
  });

  it('starts the reply timer once and sends one away message to a DM', async () => {
    jest.spyOn(SocialConversationModel, 'findOne').mockResolvedValue({ _id: 'c1', priority: 'high', providerConversationId: 't_1', slaDueAt: null, awayRepliedAt: null } as never);
    jest.spyOn(automated, 'getInboxSettings').mockResolvedValue(settings() as never);
    const send = jest.spyOn(automated, 'sendAutomatedReply').mockResolvedValue({} as never);
    await onIncomingMessage({ organizationId: 'o', workspaceId: 'w', conversationId: 'c1', text: 'hi', provider: 'facebook' });
    const update = (SocialConversationModel.updateOne as jest.Mock).mock.calls[0][1];
    expect(update.slaDueAt.getTime() - Date.now()).toBeGreaterThan(59 * 60_000);
    expect(send).toHaveBeenCalledWith('o', 'w', 'c1', 'We are away');
    expect(runner.enqueueAutomations).toHaveBeenCalledWith(expect.objectContaining({ trigger: 'inbox.message_received', conversationId: 'c1' }));
  });

  it('never sends away messages to public comments or twice in 12 hours', async () => {
    jest.spyOn(automated, 'getInboxSettings').mockResolvedValue(settings() as never);
    const send = jest.spyOn(automated, 'sendAutomatedReply').mockResolvedValue({} as never);
    jest.spyOn(SocialConversationModel, 'findOne').mockResolvedValueOnce({ _id: 'c', priority: 'normal', providerConversationId: 'comment:9', slaDueAt: new Date() } as never);
    await onIncomingMessage({ organizationId: 'o', workspaceId: 'w', conversationId: 'c', text: 'x', provider: 'instagram' });
    (SocialConversationModel.findOne as jest.Mock).mockResolvedValueOnce({ _id: 'c', priority: 'normal', providerConversationId: 't_1', slaDueAt: new Date(), awayRepliedAt: new Date(Date.now() - 3_600_000) });
    await onIncomingMessage({ organizationId: 'o', workspaceId: 'w', conversationId: 'c', text: 'x', provider: 'facebook' });
    expect(send).not.toHaveBeenCalled();
  });

  it('alerts the assignee once when a reply is overdue', async () => {
    jest.spyOn(SocialConversationModel, 'find').mockReturnValue(mockQuery([{ _id: 'c1', organizationId: 'o', workspaceId: 'w', provider: 'facebook', assignedToUserId: 'u1', slaDueAt: new Date(Date.now() - 600_000), customer: { name: 'Ravi' }, lastMessageText: 'Hello?' }]));
    const user = jest.spyOn(notify, 'notifyUser').mockResolvedValue(undefined as never);
    await checkSlaBreaches();
    expect(user).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u1', title: 'Reply overdue: Ravi on facebook' }));
    (SocialConversationModel.updateOne as jest.Mock).mockResolvedValue({ modifiedCount: 0 });
    user.mockClear();
    await checkSlaBreaches();
    expect(user).not.toHaveBeenCalled();
  });
});

describe('automation actions', () => {
  const event = { organizationId: 'o', workspaceId: 'w', conversationId: 'c1' };
  beforeEach(() => jest.restoreAllMocks());

  it('round-robin assigns to the least busy member still in the workspace', async () => {
    jest.spyOn(SocialConversationModel, 'findOne').mockResolvedValue({ _id: 'c1', assignedToUserId: null } as never);
    jest.spyOn(WorkspaceMembershipModel, 'find').mockReturnValue(mockQuery([{ userId: 'a' }, { userId: 'b' }]));
    jest.spyOn(SocialConversationModel, 'aggregate').mockResolvedValue([{ _id: 'a', count: 5 }, { _id: 'b', count: 1 }] as never);
    const update = jest.spyOn(SocialConversationModel, 'updateOne').mockResolvedValue({} as never);
    expect(await actionAssignRoundRobin(event, { userIds: ['a', 'b', 'gone'] })).toBe('assigned b');
    expect(update).toHaveBeenCalledWith({ _id: 'c1', assignedToUserId: null }, { assignedToUserId: 'b' });
  });

  it('auto-replies once a day and not to public comments', async () => {
    const send = jest.spyOn(automated, 'sendAutomatedReply').mockResolvedValue({} as never);
    jest.spyOn(SocialConversationModel, 'updateOne').mockResolvedValue({} as never);
    jest.spyOn(SocialConversationModel, 'findOne').mockResolvedValueOnce({ _id: 'c1', providerConversationId: 'comment:1', metadata: {} } as never);
    expect(await actionSendReply(event, { text: 'Thanks!' }, 'r1')).toBe('skipped: public comment');
    (SocialConversationModel.findOne as jest.Mock).mockResolvedValueOnce({ _id: 'c1', providerConversationId: 't_1', metadata: { autoReplies: { r1: new Date().toISOString() } } });
    expect(await actionSendReply(event, { text: 'Thanks!' }, 'r1')).toBe('skipped: already replied today');
    expect(send).not.toHaveBeenCalled();
  });

  it('hands off to a person when the knowledge base has no answer', async () => {
    jest.spyOn(SocialConversationModel, 'findOne').mockResolvedValue({ _id: 'c1', providerConversationId: 't_1', metadata: {}, lastMessageText: 'Can I return a used item?' } as never);
    jest.spyOn(KnowledgeArticleModel, 'find').mockReturnValue(mockQuery([{ title: 'Hours', body: 'We open at 9.' }]));
    jest.spyOn(SocialMessageModel, 'find').mockReturnValue(mockQuery([]));
    jest.spyOn(WorkspaceModel, 'findById').mockReturnValue(mockQuery({ name: 'Cafe' }));
    jest.spyOn(AiService.prototype, 'generate').mockResolvedValue({ content: '{"answerable": false}' } as never);
    const tag = jest.spyOn(SocialConversationModel, 'updateOne').mockResolvedValue({} as never);
    const team = jest.spyOn(notify, 'notifyWorkspaceMembers').mockResolvedValue(undefined);
    const send = jest.spyOn(automated, 'sendAutomatedReply');
    expect(await actionAiAnswer(event, { mode: 'send' }, 'r1')).toBe('handed off');
    expect(tag).toHaveBeenCalledWith({ _id: 'c1' }, { $addToSet: { 'customer.tags': 'needs-human' } });
    expect(team).toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('drafts (does not send) unless the rule says send', async () => {
    jest.spyOn(SocialConversationModel, 'findOne').mockResolvedValue({ _id: 'c1', providerConversationId: 't_1', metadata: {} } as never);
    jest.spyOn(KnowledgeArticleModel, 'find').mockReturnValue(mockQuery([{ title: 'Hours', body: 'We open at 9.' }]));
    jest.spyOn(SocialMessageModel, 'find').mockReturnValue(mockQuery([]));
    jest.spyOn(WorkspaceModel, 'findById').mockReturnValue(mockQuery({ name: 'Cafe' }));
    jest.spyOn(AiService.prototype, 'generate').mockResolvedValue({ content: '{"answerable": true, "reply": "We open at 9am."}' } as never);
    const note = jest.spyOn(InboxService.prototype, 'sendMessage').mockResolvedValue({} as never);
    expect(await actionAiAnswer(event, {}, 'r1')).toBe('drafted');
    expect(note.mock.calls[0]![4]).toMatchObject({ isInternalNote: true });
  });
});

describe('webhook mapping', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { mapWebhookEventToComment } = require('../src/modules/inbox/inbox-ingest.service');
  const base = { provider: 'facebook', providerEventId: 'e1', providerAccountId: 'PAGE1', eventType: 'page.feed', timestamp: new Date() };

  it('ignores the brand’s own comment replies so they can’t loop with auto-replies', () => {
    expect(mapWebhookEventToComment({ ...base, payload: { field: 'feed', item: 'comment', comment_id: 'c9', message: 'Thanks!', from: { id: 'PAGE1', name: 'Cafe' } } })).toBeNull();
  });
  it('keeps customer comments', () => {
    expect(mapWebhookEventToComment({ ...base, payload: { field: 'feed', item: 'comment', comment_id: 'c10', message: 'Open today?', from: { id: 'U1', name: 'Ravi' } } })).toMatchObject({ providerConversationId: 'comment:c10' });
  });
});

describe('reply-time targets', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(runner, 'enqueueAutomations').mockResolvedValue(undefined);
  });
  it('are not started for public comments', async () => {
    jest.spyOn(SocialConversationModel, 'findOne').mockResolvedValue({ _id: 'c', priority: 'normal', providerConversationId: 'comment:1', slaDueAt: null } as never);
    jest.spyOn(automated, 'getInboxSettings').mockResolvedValue(settings({ away: { enabled: false, text: '' } }) as never);
    const update = jest.spyOn(SocialConversationModel, 'updateOne').mockResolvedValue({} as never);
    await onIncomingMessage({ organizationId: 'o', workspaceId: 'w', conversationId: 'c', text: 'nice', provider: 'facebook' });
    expect(update).not.toHaveBeenCalled();
  });
});
