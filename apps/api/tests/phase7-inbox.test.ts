import { InboxService } from '../src/modules/inbox/inbox.service';
import { SocialConversationModel } from '@voxera/db/models/social-conversation.model';
import { SocialMessageModel } from '@voxera/db/models/social-message.model';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { SocialProviderCredentialModel } from '@voxera/db/models/social-provider-credential.model';
import { providerRegistry } from '../src/modules/social/provider-registry.service';
import { encryptionService } from '../src/common/services/encryption.service';

// A human reply stops any chatbot flow in the background; keep it out of these tests so it
// can't run after the file finishes (an error when Jest runs in band, as in CI).
jest.mock('../src/modules/inbox-automation/chatbot.service', () => ({
  ...jest.requireActual('../src/modules/inbox-automation/chatbot.service'),
  stopChatbotForHuman: jest.fn().mockResolvedValue(undefined),
}));

describe('Phase 7 Unified Inbox & Engagement Service', () => {
  let service: InboxService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new InboxService();
  });

  it('should list conversations with filters', async () => {
    jest.spyOn(SocialConversationModel, 'find').mockReturnValue({
      sort: jest.fn().mockReturnValue({
        limit: jest.fn().mockResolvedValue([
          {
            _id: 'conv-1',
            organizationId: 'org-1',
            workspaceId: 'ws-1',
            socialProviderAccountId: 'acc-1',
            provider: 'instagram',
            providerConversationId: 'ig-1',
            customer: { id: 'c1', name: 'John Doe', handle: '@johndoe', tags: [], notes: [] },
            lastMessageText: 'Hello!',
            lastMessageAt: new Date(),
            status: 'open',
            priority: 'normal',
            assignedToUserId: null,
            unreadCount: 1,
          },
        ]),
      }),
    } as any);

    const conversations = await service.listConversations('org-1', 'ws-1', { status: 'open' });
    expect(conversations.length).toBe(1);
    expect(conversations[0].customer.name).toBe('John Doe');
  });

  it('should send an outgoing message and update conversation status', async () => {
    const mockConv = {
      _id: 'conv-1',
      provider: 'instagram',
      socialProviderAccountId: 'acc-1',
      providerConversationId: 'ig-thread-1',
      lastMessageText: 'Old',
      lastMessageAt: new Date(),
      unreadCount: 2,
      customer: { id: 'c1' },
      save: jest.fn().mockResolvedValue(true),
    };

    jest.spyOn(SocialConversationModel, 'findOne').mockResolvedValue(mockConv as any);
    jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue({
      _id: 'acc-1',
      providerAccountId: 'ig-1',
      providerAccountType: 'instagram_business',
      username: 'brand',
      displayName: 'Brand',
    } as any);
    jest.spyOn(SocialProviderCredentialModel, 'findOne').mockResolvedValue({
      encryptedValue: { ciphertext: 'x' },
      credentialType: 'page_access_token',
    } as any);
    jest.spyOn(encryptionService, 'decrypt').mockReturnValue('token');
    jest.spyOn(providerRegistry, 'get').mockReturnValue({
      sendReply: jest.fn().mockResolvedValue({ providerMessageId: 'prov-1' }),
    } as any);
    jest.spyOn(SocialMessageModel, 'create').mockResolvedValue({
      _id: 'msg-1',
      conversationId: 'conv-1',
      provider: 'instagram',
      providerMessageId: 'prov-1',
      direction: 'outgoing',
      author: { id: 'u1', name: 'Agent', isAgent: true },
      content: 'Thanks for reaching out!',
      isInternalNote: false,
      sentAt: new Date(),
      deliveryStatus: 'delivered',
    } as any);

    const result = await service.sendMessage(
      'org-1',
      'ws-1',
      'conv-1',
      { id: 'u1', name: 'Agent' },
      { content: 'Thanks for reaching out!' }
    );

    expect(result).toBeDefined();
    expect(result.content).toBe('Thanks for reaching out!');
    expect(mockConv.save).toHaveBeenCalled();
  });
});
