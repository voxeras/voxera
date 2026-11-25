import { BadRequestError } from '../../common/errors/bad-request-error';
import { PublicationModel } from '../../database/models/publication.model';
import { SocialConversationModel } from '../../database/models/social-conversation.model';
import { hasScope, loadStudioSession } from '../social/studio-session';
import { cachedStudioReport, runStudio } from './studio-support';
import {
  BlueskyClient,
  GoogleBusinessClient,
  mapLocalPost,
  MastodonClient,
  RedditClient,
  sessionFromCredentials,
  TelegramClient,
  WhatsAppClient,
} from '@voxera/social';

function bluesky(credentials: any) {
  return new BlueskyClient(sessionFromCredentials(credentials));
}

export class BlueskyStudioService {
  private async open(organizationId: string, accountId: string) {
    const session = await loadStudioSession({ organizationId, accountId, provider: 'bluesky' });
    return { ...session, client: bluesky(session.credentials) };
  }

  async capabilities(organizationId: string, accountId: string) {
    const { account } = await this.open(organizationId, accountId);
    return { accountId, displayName: account.displayName, insights: true };
  }

  async list(organizationId: string, accountId: string, pageToken?: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.authorFeed(pageToken));
  }

  async remove(organizationId: string, accountId: string, rkey: string) {
    const { client } = await this.open(organizationId, accountId);
    await runStudio(() => client.deletePost(rkey));
    return { deleted: true };
  }

  async reply(organizationId: string, accountId: string, body: { text: string; uri?: string; cid?: string }) {
    const { client } = await this.open(organizationId, accountId);
    if (!body.uri || !body.cid) throw new BadRequestError('Bluesky reply needs the post uri and cid.');
    const created = await runStudio(() =>
      client.createRecord('app.bsky.feed.post', {
        $type: 'app.bsky.feed.post',
        text: body.text,
        createdAt: new Date().toISOString(),
        reply: { root: { uri: body.uri, cid: body.cid }, parent: { uri: body.uri, cid: body.cid } },
      })
    );
    return created;
  }

  async react(organizationId: string, accountId: string, body: { action: 'like' | 'repost'; uri: string; cid: string }) {
    const { client } = await this.open(organizationId, accountId);
    const collection = body.action === 'like' ? 'app.bsky.feed.like' : 'app.bsky.feed.repost';
    return runStudio(() =>
      client.createRecord(collection, {
        $type: collection,
        subject: { uri: body.uri, cid: body.cid },
        createdAt: new Date().toISOString(),
      })
    );
  }
}

export class RedditStudioService {
  private async open(organizationId: string, accountId: string) {
    const session = await loadStudioSession({ organizationId, accountId, provider: 'reddit' });
    return { ...session, client: new RedditClient(session.credentials.accessToken) };
  }

  async capabilities(organizationId: string, accountId: string) {
    const { account, client, credentials } = await this.open(organizationId, accountId);
    const moderated = hasScope(credentials, 'mysubreddits') ? await runStudio(() => client.moderated()) : [];
    return { accountId, displayName: account.displayName, insights: true, moderated };
  }

  async list(organizationId: string, accountId: string, pageToken?: string) {
    const { client, account } = await this.open(organizationId, accountId);
    return runStudio(() => client.submissions(account.username, pageToken));
  }

  async comments(organizationId: string, accountId: string, postId: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.comments(postId));
  }

  async reply(organizationId: string, accountId: string, thingId: string, text: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.form('/api/comment', { thing_id: thingId, text, api_type: 'json' }));
  }

  async edit(organizationId: string, accountId: string, thingId: string, text: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.form('/api/editusertext', { thing_id: thingId, text, api_type: 'json' }));
  }

  async remove(organizationId: string, accountId: string, thingId: string) {
    const { client } = await this.open(organizationId, accountId);
    await runStudio(() => client.form('/api/del', { id: thingId }));
    return { deleted: true };
  }

  async vote(organizationId: string, accountId: string, thingId: string, dir: number) {
    const { client } = await this.open(organizationId, accountId);
    await runStudio(() => client.form('/api/vote', { id: thingId, dir: String(dir) }));
    return { voted: dir };
  }

  async moderate(organizationId: string, accountId: string, body: { action: string; id: string; how?: string; state?: boolean }) {
    const { client, credentials } = await this.open(organizationId, accountId);
    if (!hasScope(credentials, 'modposts')) throw new BadRequestError('Reconnect Reddit with moderator access.');
    const path =
      body.action === 'approve' ? '/api/approve'
      : body.action === 'distinguish' ? '/api/distinguish'
      : body.action === 'sticky' ? '/api/set_subreddit_sticky'
      : body.action === 'lock' ? '/api/lock'
      : '/api/remove';
    const fields: Record<string, string> = { id: body.id };
    if (body.action === 'distinguish') fields.how = body.how || 'yes';
    if (body.action === 'sticky') fields.state = String(body.state !== false);
    return runStudio(() => client.form(path, fields));
  }
}

export class GoogleBusinessStudioService {
  private async open(organizationId: string, accountId: string) {
    const session = await loadStudioSession({ organizationId, accountId, provider: 'google_business' });
    return { ...session, client: new GoogleBusinessClient(session.credentials.accessToken) };
  }

  async capabilities(organizationId: string, accountId: string) {
    const { account } = await this.open(organizationId, accountId);
    return { accountId, displayName: account.displayName, insights: true };
  }

  async list(organizationId: string, accountId: string) {
    const { client, account } = await this.open(organizationId, accountId);
    const data = await runStudio(() => client.posts(account.providerAccountId));
    return { items: (data.localPosts || []).map(mapLocalPost), nextPageToken: data.nextPageToken || null };
  }

  async update(organizationId: string, accountId: string, name: string, summary: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.updatePost(name, { summary }, 'summary'));
  }

  async remove(organizationId: string, accountId: string, name: string) {
    const { client } = await this.open(organizationId, accountId);
    await runStudio(() => client.deletePost(name));
    return { deleted: true };
  }

  async reviews(organizationId: string, accountId: string) {
    const { client, account } = await this.open(organizationId, accountId);
    const data = await runStudio(() => client.reviews(account.providerAccountId));
    return (data.reviews || []).map((review: any) => ({
      id: review.name,
      text: review.comment || '',
      author: review.reviewer?.displayName || 'Google reviewer',
      createdAt: review.createTime,
      reply: review.reviewReply?.comment || null,
    }));
  }

  async reply(organizationId: string, accountId: string, name: string, text: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.replyToReview(name, text));
  }

  async insights(organizationId: string, workspaceId: string, accountId: string, refresh?: string) {
    const { client, account } = await this.open(organizationId, accountId);
    const locationId = String(account.providerAccountId.split('/locations/')[1] || '');
    return cachedStudioReport({
      organizationId,
      workspaceId,
      accountId,
      provider: 'google_business',
      cacheKey: 'performance',
      refresh: refresh === '1',
      load: () => runStudio(async () => ({ rows: [await client.performance(`locations/${locationId}`)] })),
    });
  }
}

export class MastodonStudioService {
  private async open(organizationId: string, accountId: string) {
    const session = await loadStudioSession({ organizationId, accountId, provider: 'mastodon' });
    const instance = String(session.credentials.tokenMetadata?.instance || session.account.metadata?.instance || '');
    if (!instance) throw new BadRequestError('Reconnect Mastodon so the server address is saved.');
    return { ...session, client: new MastodonClient(instance, session.credentials.accessToken) };
  }

  async capabilities(organizationId: string, accountId: string) {
    const { account } = await this.open(organizationId, accountId);
    return { accountId, displayName: account.displayName, insights: true };
  }

  async list(organizationId: string, accountId: string, pageToken?: string) {
    const { client, account } = await this.open(organizationId, accountId);
    return runStudio(() => client.statuses(account.providerAccountId, pageToken));
  }

  async replies(organizationId: string, accountId: string, statusId: string) {
    const { client } = await this.open(organizationId, accountId);
    const context = await runStudio(() => client.context(statusId));
    return (context.descendants || []).map((status: any) => ({
      id: status.id,
      text: String(status.content || '').replace(/<[^>]+>/g, ''),
      author: status.account?.acct || 'mastodon',
      createdAt: status.created_at,
    }));
  }

  async reply(organizationId: string, accountId: string, statusId: string, text: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.createStatus({ status: text, in_reply_to_id: statusId }));
  }

  async edit(organizationId: string, accountId: string, statusId: string, text: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.editStatus(statusId, text));
  }

  async remove(organizationId: string, accountId: string, statusId: string) {
    const { client } = await this.open(organizationId, accountId);
    await runStudio(() => client.deleteStatus(statusId));
    return { deleted: true };
  }

  async interact(organizationId: string, accountId: string, statusId: string, action: 'reblog' | 'favourite' | 'bookmark') {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.action(statusId, action));
  }
}

export class WhatsAppStudioService {
  private async open(organizationId: string, accountId: string) {
    const session = await loadStudioSession({ organizationId, accountId, provider: 'whatsapp' });
    return {
      ...session,
      client: new WhatsAppClient(session.credentials.accessToken, session.account.providerAccountId),
    };
  }

  async capabilities(organizationId: string, accountId: string) {
    const { account } = await this.open(organizationId, accountId);
    return { accountId, displayName: account.displayName, insights: false };
  }

  async conversations(organizationId: string, accountId: string) {
    const rows = await SocialConversationModel.find({
      organizationId,
      socialProviderAccountId: accountId,
      provider: 'whatsapp',
      deletedAt: null,
    }).sort({ lastMessageAt: -1 }).limit(50);
    return {
      items: rows.map((row) => ({
        id: row.providerConversationId,
        text: row.lastMessageText,
        createdAt: row.lastMessageAt,
        type: row.customer?.name || 'WhatsApp',
        customerId: row.customer?.id,
      })),
    };
  }

  async templates(organizationId: string, accountId: string) {
    const { client, account } = await this.open(organizationId, accountId);
    const wabaId = account.metadata?.wabaId;
    if (!wabaId) throw new BadRequestError('Reconnect WhatsApp so the business account id is saved.');
    const data = await runStudio(() => client.templates(String(wabaId)));
    return (data.data || []).map((row: any) => ({
      id: row.id,
      name: row.name,
      language: row.language,
      status: row.status,
    }));
  }

  async sendTemplate(organizationId: string, accountId: string, body: { to: string; name: string; language: string }) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.sendTemplate(body.to, body.name, body.language));
  }
}

export class TelegramStudioService {
  private async open(organizationId: string, accountId: string) {
    const session = await loadStudioSession({ organizationId, accountId, provider: 'telegram' });
    return { ...session, client: new TelegramClient(session.credentials.accessToken) };
  }

  async capabilities(organizationId: string, accountId: string) {
    const { account, client } = await this.open(organizationId, accountId);
    const chat = await runStudio(() => client.call('getChat', { chat_id: account.providerAccountId }));
    return {
      accountId,
      displayName: account.displayName,
      insights: chat.member_count !== undefined,
      memberCount: chat.member_count ?? null,
      linkedChatId: chat.linked_chat_id || null,
    };
  }

  async list(organizationId: string, accountId: string) {
    const rows = await PublicationModel.find({
      organizationId,
      socialProviderAccountId: accountId,
      status: 'published',
      deletedAt: null,
      providerPublicationId: { $ne: null },
    }).sort({ updatedAt: -1 }).limit(25);
    return {
      items: rows.map((row) => ({
        id: row.providerPublicationId,
        text: row.content?.text || '',
        createdAt: row.updatedAt,
        permalink: row.providerPublicationUrl,
        type: 'message',
      })),
    };
  }

  async edit(organizationId: string, accountId: string, messageId: string, text: string) {
    const { client, account } = await this.open(organizationId, accountId);
    return runStudio(() => client.call('editMessageText', { chat_id: account.providerAccountId, message_id: Number(messageId), text }));
  }

  async remove(organizationId: string, accountId: string, messageId: string) {
    const { client, account } = await this.open(organizationId, accountId);
    await runStudio(() => client.call('deleteMessage', { chat_id: account.providerAccountId, message_id: Number(messageId) }));
    return { deleted: true };
  }

  async pin(organizationId: string, accountId: string, messageId: string) {
    const { client, account } = await this.open(organizationId, accountId);
    await runStudio(() => client.call('pinChatMessage', { chat_id: account.providerAccountId, message_id: Number(messageId) }));
    return { pinned: true };
  }

  async discussion(organizationId: string, accountId: string) {
    const { client, account } = await this.open(organizationId, accountId);
    const chat = await runStudio(() => client.call('getChat', { chat_id: account.providerAccountId }));
    if (!chat.linked_chat_id) return [];
    const updates = await runStudio(() => client.call('getUpdates', { timeout: 0, allowed_updates: ['message'] }));
    return (updates || [])
      .filter((row: any) => String(row.message?.chat?.id) === String(chat.linked_chat_id) && row.message?.text)
      .map((row: any) => ({
        id: String(row.message.message_id),
        text: row.message.text,
        author: row.message.from?.username || row.message.from?.first_name || 'Telegram',
        createdAt: new Date(row.message.date * 1000).toISOString(),
      }));
  }

  async reply(organizationId: string, accountId: string, messageId: string, text: string) {
    const { client, account } = await this.open(organizationId, accountId);
    const chat = await runStudio(() => client.call('getChat', { chat_id: account.providerAccountId }));
    if (!chat.linked_chat_id) throw new BadRequestError('This channel has no linked discussion group.');
    return runStudio(() =>
      client.call('sendMessage', {
        chat_id: chat.linked_chat_id,
        text,
        reply_to_message_id: Number(messageId),
      })
    );
  }
}

export const blueskyStudio = new BlueskyStudioService();
export const redditStudio = new RedditStudioService();
export const googleBusinessStudio = new GoogleBusinessStudioService();
export const mastodonStudio = new MastodonStudioService();
export const whatsappStudio = new WhatsAppStudioService();
export const telegramStudio = new TelegramStudioService();
