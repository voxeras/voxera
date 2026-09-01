import { inboxApi } from '../lib/api/inbox';

describe('Frontend Phase E: Unified Inbox API', () => {
  it('should list customer engagement conversations', async () => {
    const conversations = await inboxApi.listConversations();
    expect(conversations).toBeDefined();
    expect(conversations.length).toBeGreaterThan(0);
    expect(conversations[0]).toHaveProperty('customer');
    expect(conversations[0]).toHaveProperty('status');
  });

  it('should fetch thread messages and support internal notes', async () => {
    const messages = await inboxApi.getMessages('conv-1');
    expect(messages).toBeDefined();
    expect(messages.length).toBeGreaterThan(0);
    const note = messages.find((m) => m.isInternalNote);
    expect(note).toBeDefined();
  });

  it('should support sending public messages and internal notes', async () => {
    const sent = await inboxApi.sendMessage('conv-1', {
      content: 'Testing reply dispatch',
      isInternalNote: false,
    });
    expect(sent).toBeDefined();
    expect(sent.content).toBe('Testing reply dispatch');
  });

  it('should list canned response macros', async () => {
    const replies = await inboxApi.getSavedReplies();
    expect(replies).toBeDefined();
    expect(replies.length).toBeGreaterThan(0);
    expect(replies[0].shortcut).toBeDefined();
  });
});
