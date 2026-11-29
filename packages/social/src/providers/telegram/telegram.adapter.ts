import { BaseSocialProviderAdapter } from '../../core/provider.adapter';
import type { ProviderInfo } from '../../core/provider.types';
import type { DiscoverAccountsParams, DiscoveryResult } from '../../core/discovery.types';
import type { RawCredentials } from '../../core/credential.types';
import { resolveAccountCapabilities } from '../../core/provider.capabilities';
import { SocialOAuthFailedError } from '../../core/errors';
import { categorizeHttpStatus, publishFailure } from '../../core/provider-http';
import type {
  ListRecentCommentsInput,
  ProviderInboxComment,
  PublishInput,
  PublishResult,
  SendReplyInput,
  SendReplyResult,
} from '../../core/publishing.types';
import { TelegramClient } from './telegram-client';

export class TelegramProviderAdapter extends BaseSocialProviderAdapter {
  constructor() {
    super('telegram', 'Telegram');
  }

  isConfigured() {
    return true;
  }

  getInfo(): ProviderInfo {
    return {
      provider: 'telegram',
      displayName: 'Telegram',
      description: 'Connect a bot that is an admin of a channel to post, edit, delete, and pin.',
      authMethod: 'api_key',
      supportedAccountTypes: ['telegram_channel'],
      features: { publishing: true, analytics: true, webhooks: false, tokenRefresh: false, accountDiscovery: true },
      documentationUrl: 'https://core.telegram.org/bots/api',
    };
  }

  async getAuthorizationUrl(): Promise<string> {
    throw new SocialOAuthFailedError('Telegram connects with a bot token, not an OAuth redirect');
  }

  async exchangeAuthorizationCode(): Promise<never> {
    throw new SocialOAuthFailedError('Telegram connects with a bot token, not an OAuth redirect');
  }

  async connectBot(botToken: string, channel: string): Promise<DiscoveryResult> {
    const client = new TelegramClient(botToken);
    const me = await client.call('getMe');
    const chat = await client.call('getChat', { chat_id: channel });
    const member = await client.call('getChatMember', { chat_id: chat.id, user_id: me.id });
    if (!['administrator', 'creator'].includes(member.status)) {
      throw new SocialOAuthFailedError('The bot must be an administrator of that channel');
    }
    const credentials: RawCredentials = {
      accessToken: botToken,
      credentialType: 'channel_token',
      tokenMetadata: { chatId: String(chat.id), botId: me.id, linkedChatId: chat.linked_chat_id || null },
    };
    return this.discoverAccounts({ credentials });
  }

  async discoverAccounts(params: DiscoverAccountsParams): Promise<DiscoveryResult> {
    const client = new TelegramClient(params.credentials.accessToken);
    const chatId = params.credentials.tokenMetadata?.chatId;
    const chat = await client.call('getChat', { chat_id: chatId });
    const username = chat.username ? `@${chat.username}` : String(chat.id);
    return {
      accounts: [{
        provider: 'telegram',
        providerAccountId: String(chat.id),
        providerAccountType: 'telegram_channel',
        username,
        displayName: chat.title || username,
        profilePictureUrl: null,
        profileUrl: chat.username ? `https://t.me/${chat.username}` : null,
        metadata: {
          chatId: String(chat.id),
          linkedChatId: chat.linked_chat_id || null,
          memberCount: chat.member_count ?? null,
        },
        capabilities: resolveAccountCapabilities('telegram', 'telegram_channel', []),
      }],
      primaryCredentials: params.credentials,
    };
  }

  async refreshCredentials(credentials: RawCredentials): Promise<RawCredentials> {
    return credentials;
  }

  async validateCredentials(credentials: RawCredentials) {
    try {
      await new TelegramClient(credentials.accessToken).call('getMe');
      return { isValid: true };
    } catch (error: any) {
      return { isValid: false, error: error.message };
    }
  }

  async publish(input: PublishInput): Promise<PublishResult> {
    try {
      const client = new TelegramClient(input.credentials.accessToken);
      const chatId = input.account.providerAccountId;
      const pollOptions = Array.isArray(input.providerOptions.pollOptions)
        ? input.providerOptions.pollOptions.map(String).filter(Boolean)
        : [];
      let sent: any;
      if (pollOptions.length > 1 && input.providerOptions.pollQuestion) {
        sent = await client.call('sendPoll', {
          chat_id: chatId,
          question: String(input.providerOptions.pollQuestion),
          options: pollOptions.map((text) => ({ text })),
        });
      } else if (input.media.filter((item) => item.mediaType === 'image').length > 1) {
        const group = await client.call('sendMediaGroup', {
          chat_id: chatId,
          media: input.media.filter((item) => item.mediaType === 'image').slice(0, 10).map((item, index) => ({
            type: 'photo',
            media: item.url,
            caption: index === 0 ? input.content.text : undefined,
          })),
        });
        sent = Array.isArray(group) ? group[0] : group;
      } else if (input.media.some((item) => item.mediaType === 'video')) {
        const video = input.media.find((item) => item.mediaType === 'video');
        sent = await client.call('sendVideo', { chat_id: chatId, video: video?.url, caption: input.content.text });
      } else if (input.media.some((item) => item.mediaType === 'image')) {
        const image = input.media.find((item) => item.mediaType === 'image');
        sent = await client.call('sendPhoto', { chat_id: chatId, photo: image?.url, caption: input.content.text });
      } else {
        sent = await client.call('sendMessage', { chat_id: chatId, text: input.content.text || input.content.linkUrl || '' });
      }
      if (input.providerOptions.pin && sent?.message_id) {
        await client.call('pinChatMessage', { chat_id: chatId, message_id: sent.message_id });
      }
      const username = input.account.username?.replace(/^@/, '');
      return {
        success: true,
        providerPublicationId: sent?.message_id ? String(sent.message_id) : null,
        providerPublicationUrl: username && sent?.message_id ? `https://t.me/${username}/${sent.message_id}` : null,
      };
    } catch (error: any) {
      return publishFailure('TELEGRAM_PUBLISH', error.message || 'Telegram send failed', categorizeHttpStatus(error.status || 500), error.details);
    }
  }

  async sendReply(input: SendReplyInput): Promise<SendReplyResult> {
    const sent = await new TelegramClient(input.credentials.accessToken).call('sendMessage', {
      chat_id: input.customerId || input.account.providerAccountId,
      text: input.text,
      reply_to_message_id: Number(input.providerConversationId) || undefined,
    });
    return { providerMessageId: String(sent.message_id || '') };
  }

  async listRecentComments(input: ListRecentCommentsInput): Promise<ProviderInboxComment[]> {
    const updates = await new TelegramClient(input.credentials.accessToken).call('getUpdates', {
      timeout: 0,
      allowed_updates: ['message'],
    });
    const linked = input.credentials.tokenMetadata?.linkedChatId;
    if (!linked) return [];
    return (updates || []).flatMap((update: any) => {
      const message = update.message;
      if (!message?.text) return [];
      if (String(message.chat?.id) !== String(linked)) return [];
      return [{
        provider: 'telegram',
        providerAccountId: input.account.providerAccountId,
        providerConversationId: String(message.message_id),
        providerMessageId: String(message.message_id),
        customer: {
          id: String(message.chat?.id),
          name: [message.from?.first_name, message.from?.last_name].filter(Boolean).join(' ') || 'Telegram',
          handle: message.from?.username || '',
        },
        text: message.text,
        sentAt: new Date((message.date || Date.now() / 1000) * 1000),
        metadata: { chatId: message.chat?.id },
      }];
    });
  }
}
