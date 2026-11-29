import { advance, fill, matchOption, startState, triggers, validateFlow, type FlowDefinition } from '../src/modules/inbox-automation/chatbot-engine';
import { handleChatbot, handoffNote, stopChatbotForHuman, checkChatbotTimeouts } from '../src/modules/inbox-automation/chatbot.service';
import * as automated from '../src/modules/inbox-automation/automated-reply';
import * as notify from '../src/modules/notifications/workspace-notify';
import { ChatbotFlowModel } from '@voxera/db/models/chatbot-flow.model';
import { SocialConversationModel } from '@voxera/db/models/social-conversation.model';
import { SocialMessageModel } from '@voxera/db/models/social-message.model';
import { InboxContactModel } from '@voxera/db/models/inbox-contact.model';
import { InboxService } from '../src/modules/inbox/inbox.service';
import { mockQuery } from './setup/mock-query';

/** Lead qualification: question → collect email → lookup → hand off. */
const leadFlow: FlowDefinition = {
  startStepId: 'hello',
  steps: [
    { id: 'hello', type: 'message', text: 'Hi {name}! I’m the Acme assistant.', next: 'topic' },
    { id: 'topic', type: 'question', text: 'What can I help with?', options: [{ label: 'Pricing', next: 'email' }, { label: 'Order status', next: 'order' }, { label: 'Something else', next: 'human' }] },
    { id: 'email', type: 'collect', text: 'What’s your work email?', field: 'email', next: 'lookup' },
    { id: 'lookup', type: 'lookup', foundNext: 'known', notFoundNext: 'human' },
    { id: 'known', type: 'message', text: 'Welcome back, {name}.', next: 'human' },
    { id: 'order', type: 'collect', text: 'What’s the order number?', field: 'order', next: 'human' },
    { id: 'human', type: 'handoff', text: 'Thanks! Someone from sales will reply here shortly.', tag: 'lead' },
  ],
};
const ctx = (over: Partial<Parameters<typeof advance>[3]> = {}) => ({
  timeoutMinutes: 60,
  classify: async () => 'question',
  lookupContact: async () => null,
  now: new Date('2026-11-28T10:00:00Z'),
  ...over,
});

describe('chatbot engine', () => {
  it('runs message steps until a question, then waits', async () => {
    const r = await advance(leadFlow, startState('f1'), null, ctx());
    expect(r.replies).toHaveLength(2);
    expect(r.replies[0]).toBe('Hi! I’m the Acme assistant.');
    expect(r.replies[1]).toContain('1. Pricing\n2. Order status\n3. Something else');
    expect(r.state).toMatchObject({ status: 'active', stepId: 'topic', expiresAt: '2026-11-28T11:00:00.000Z' });
  });

  it('accepts a number or the option text, collects and validates an email, then hands off with a tag', async () => {
    let r = await advance(leadFlow, startState('f1'), null, ctx());
    r = await advance(leadFlow, r.state, 'pricing', ctx());
    expect(r.state.stepId).toBe('email');
    r = await advance(leadFlow, r.state, 'not an email', ctx());
    expect(r.replies[0]).toMatch(/doesn’t look like an email/);
    expect(r.state.retries).toBe(1);
    r = await advance(leadFlow, r.state, 'Ravi@Acme.io', ctx({ lookupContact: async () => ({ name: 'Ravi Kumar', email: 'ravi@acme.io' }) }));
    expect(r.replies).toEqual(['Welcome back, Ravi Kumar.', 'Thanks! Someone from sales will reply here shortly.']);
    expect(r.state).toMatchObject({ status: 'handoff', tag: 'lead', stepId: null });
    expect(r.state.vars).toMatchObject({ topic: 'Pricing', email: 'ravi@acme.io', name: 'Ravi Kumar' });
  });

  it('asks once more on an unknown answer, then hands off', async () => {
    let r = await advance(leadFlow, startState('f1'), null, ctx());
    r = await advance(leadFlow, r.state, 'banana', ctx());
    expect(r.replies[0]).toMatch(/^Sorry, I didn’t catch that/);
    r = await advance(leadFlow, r.state, 'still banana', ctx());
    expect(r.state.status).toBe('handoff');
    expect(r.state.handoffReason).toMatch(/didn’t match/);
  });

  it('branches on the AI intent of the customer’s message', async () => {
    const flow: FlowDefinition = {
      startStepId: 'b',
      steps: [
        { id: 'b', type: 'branch', routes: [{ intent: 'complaint', next: 'sorry' }], defaultNext: 'bye' },
        { id: 'sorry', type: 'handoff', text: 'Sorry about that, a person will help.', tag: 'complaint' },
        { id: 'bye', type: 'end', text: 'Thanks for your message!' },
      ],
    };
    const s = startState('f');
    s.vars.lastMessage = 'This is the worst service';
    const r = await advance(flow, s, null, ctx({ classify: async () => 'complaint' }));
    expect(r.state).toMatchObject({ status: 'handoff', tag: 'complaint' });
    const ok = await advance(flow, startState('f'), null, ctx({ classify: async () => 'praise' }));
    expect(ok).toMatchObject({ replies: ['Thanks for your message!'], state: { status: 'done' } });
  });

  it('matches options flexibly and fills only known values', () => {
    const opts = [{ label: 'Pricing' }, { label: 'Order status' }];
    expect(matchOption(opts, '2')).toBe(1);
    expect(matchOption(opts, 'option 1')).toBe(0);
    expect(matchOption(opts, 'order')).toBe(1);
    expect(matchOption(opts, '7')).toBe(-1);
    expect(fill('Hi {name}, order {order}.', { name: 'Asha' })).toBe('Hi Asha, order.');
  });

  it('rejects flows with missing steps or loops that never wait', () => {
    expect(validateFlow(leadFlow)).toEqual([]);
    expect(validateFlow({ startStepId: 'a', steps: [{ id: 'a', type: 'message', text: 'x', next: 'nope' }] })).toEqual(['Step "a" points to a missing step "nope"']);
    const loop = validateFlow({ startStepId: 'a', steps: [{ id: 'a', type: 'message', text: 'x', next: 'b' }, { id: 'b', type: 'message', text: 'y', next: 'a' }] });
    expect(loop.join()).toMatch(/loop without waiting/);
  });

  it('triggers on whole keywords, provider filters, or new conversations', () => {
    const t = { type: 'keyword' as const, keywords: ['price'], providers: ['instagram'] };
    expect(triggers(t, { text: 'What is the PRICE?', provider: 'instagram', isNewConversation: false })).toBe(true);
    expect(triggers(t, { text: 'priceless', provider: 'instagram', isNewConversation: false })).toBe(false);
    expect(triggers(t, { text: 'price', provider: 'facebook', isNewConversation: false })).toBe(false);
    expect(triggers({ type: 'new_conversation', keywords: [], providers: [] }, { text: 'hi', provider: 'x', isNewConversation: true })).toBe(true);
  });
});

describe('chatbot in the inbox', () => {
  const flowDoc = { _id: 'flow1', name: 'Lead bot', enabled: true, trigger: { type: 'keyword', keywords: ['price'], providers: [] }, timeoutMinutes: 60, ...leadFlow };
  const conv = (metadata: Record<string, unknown> = {}) => ({ _id: 'c1', organizationId: 'org', workspaceId: 'ws', provider: 'instagram', providerConversationId: 'dm_1', customer: { id: 'u1', name: 'Ravi' }, metadata });

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(notify, 'notifyWorkspaceMembers').mockResolvedValue(undefined);
    jest.spyOn(InboxService.prototype, 'sendMessage').mockResolvedValue({} as never);
    jest.spyOn(InboxContactModel, 'findOne').mockReturnValue({ lean: async () => null } as never);
  });

  it('starts a flow on its keyword, sends one message per turn, and stores the state', async () => {
    jest.spyOn(SocialConversationModel, 'findOne').mockResolvedValue(conv() as never);
    jest.spyOn(ChatbotFlowModel, 'find').mockReturnValue(mockQuery([flowDoc]));
    jest.spyOn(SocialMessageModel, 'countDocuments').mockResolvedValue(3 as never);
    const send = jest.spyOn(automated, 'sendAutomatedReply').mockResolvedValue({} as never);
    const save = jest.spyOn(SocialConversationModel, 'updateOne').mockResolvedValue({} as never);
    expect(await handleChatbot({ organizationId: 'org', workspaceId: 'ws', conversationId: 'c1', text: 'price please', provider: 'instagram' })).toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][3]).toContain('What can I help with?');
    expect((save.mock.calls[0][1] as any).$set['metadata.chatbot']).toMatchObject({ flowId: 'flow1', stepId: 'topic', status: 'active' });
  });

  it('leaves public comments and unmatched messages to the normal rules', async () => {
    jest.spyOn(SocialConversationModel, 'findOne').mockResolvedValue({ ...conv(), providerConversationId: 'comment:123' } as never);
    expect(await handleChatbot({ organizationId: 'org', workspaceId: 'ws', conversationId: 'c1', text: 'price', provider: 'instagram' })).toBe(false);
    (SocialConversationModel.findOne as jest.Mock).mockResolvedValue(conv());
    jest.spyOn(ChatbotFlowModel, 'find').mockReturnValue(mockQuery([flowDoc]));
    jest.spyOn(SocialMessageModel, 'countDocuments').mockResolvedValue(0 as never);
    expect(await handleChatbot({ organizationId: 'org', workspaceId: 'ws', conversationId: 'c1', text: 'hello', provider: 'instagram' })).toBe(false);
  });

  it('continues an active flow and hands off with a note of what it learned', async () => {
    const state = { ...startState('flow1'), stepId: 'order', expiresAt: new Date(Date.now() + 60_000).toISOString(), vars: { topic: 'Order status' } };
    jest.spyOn(SocialConversationModel, 'findOne').mockResolvedValue(conv({ chatbot: state }) as never);
    jest.spyOn(ChatbotFlowModel, 'findOne').mockReturnValue({ lean: async () => flowDoc } as never);
    jest.spyOn(automated, 'sendAutomatedReply').mockResolvedValue({} as never);
    jest.spyOn(SocialConversationModel, 'updateOne').mockResolvedValue({} as never);
    expect(await handleChatbot({ organizationId: 'org', workspaceId: 'ws', conversationId: 'c1', text: 'It is ORD-4411', provider: 'instagram' })).toBe(true);
    const note = (InboxService.prototype.sendMessage as jest.Mock).mock.calls[0][4];
    expect(note).toMatchObject({ isInternalNote: true });
    expect(note.content).toContain('Order: ORD-4411');
    expect(notify.notifyWorkspaceMembers).toHaveBeenCalledWith(expect.objectContaining({ title: expect.stringMatching(/Chatbot handed over/) }));
  });

  it('stops for a teammate, and hands over customers who stop answering', async () => {
    const update = jest.spyOn(SocialConversationModel, 'updateOne').mockResolvedValue({ modifiedCount: 1 } as never);
    await stopChatbotForHuman('c1');
    expect(update.mock.calls[0][0]).toEqual({ _id: 'c1', 'metadata.chatbot.status': 'active' });
    const state = { ...startState('flow1'), stepId: 'topic', expiresAt: new Date(Date.now() - 1000).toISOString() };
    jest.spyOn(SocialConversationModel, 'find').mockReturnValue(mockQuery([conv({ chatbot: state })]));
    jest.spyOn(ChatbotFlowModel, 'findById').mockReturnValue({ select: () => ({ lean: async () => ({ name: 'Lead bot' }) }) } as never);
    expect(await checkChatbotTimeouts()).toEqual({ handed: 1 });
    expect(handoffNote('Lead bot', { ...state, handoffReason: 'The customer stopped answering the chatbot' })).toContain('Reason: The customer stopped answering');
  });
});
