import { inboxApi } from '../lib/api/inbox';
import { mockApi, forbidden } from './helpers/mock-api';

describe('Frontend Phase E: Unified Inbox API', () => {
  it('lists conversations and surfaces plan errors instead of an empty inbox', async () => {
    mockApi({ 'GET /api/v1/inbox/conversations': [{ id: 'conv-1', status: 'open', customer: { name: 'Ana' } }] });
    expect((await inboxApi.listConversations())[0]).toHaveProperty('customer');

    mockApi({ 'GET /api/v1/inbox/conversations': forbidden() });
    await expect(inboxApi.listConversations()).rejects.toMatchObject({ statusCode: 403 });
  });

  it('fetches thread messages including internal notes', async () => {
    mockApi({
      'GET /api/v1/inbox/conversations/conv-1/messages': [
        { id: 'm1', content: 'Hi', isInternalNote: false },
        { id: 'm2', content: 'VIP customer', isInternalNote: true },
      ],
    });
    expect((await inboxApi.getMessages('conv-1')).find((m) => m.isInternalNote)).toBeDefined();
  });

  it('sends a reply to the conversation', async () => {
    const { calls } = mockApi({
      'POST /api/v1/inbox/conversations/conv-1/messages': { id: 'm3', content: 'Testing reply dispatch' },
    });
    const sent = await inboxApi.sendMessage('conv-1', { content: 'Testing reply dispatch', isInternalNote: false });
    expect(sent.content).toBe('Testing reply dispatch');
    expect(calls[0].body).toMatchObject({ content: 'Testing reply dispatch', isInternalNote: false });
  });

  it('lists saved replies', async () => {
    mockApi({ 'GET /api/v1/inbox/saved-replies': [{ id: 'r1', shortcut: '/thanks', content: 'Thanks!' }] });
    expect((await inboxApi.getSavedReplies())[0].shortcut).toBe('/thanks');
  });
});
