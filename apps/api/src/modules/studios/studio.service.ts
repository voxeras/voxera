import { meteredXRead } from '../../common/vendors';
import {
  LinkedInStudioClient,
  MetaProviderAdapter,
  MetaStudioClient,
  PinterestStudioClient,
  ThreadsStudioClient,
  TikTokStudioClient,
  XStudioClient,
} from '@voxera/social';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { providerRegistry } from '../social/provider-registry.service';
import { hasScope, loadStudioSession } from '../social/studio-session';
import { cachedStudioReport, runStudio, StudioApiError } from './studio-support';

function range(startDate?: string, endDate?: string) {
  const end = endDate || new Date().toISOString().slice(0, 10);
  const start = startDate || new Date(Date.now() - 28 * 86400000).toISOString().slice(0, 10);
  return { startDate: start, endDate: end };
}

export class FacebookStudioService {
  private async open(organizationId: string, accountId: string) {
    const session = await loadStudioSession({ organizationId, accountId, provider: ['facebook', 'meta'] });
    return { ...session, client: new MetaStudioClient(session.credentials.accessToken) };
  }

  async capabilities(organizationId: string, accountId: string) {
    const { credentials, account } = await this.open(organizationId, accountId);
    const canModerate = hasScope(credentials, 'pages_manage_engagement');
    return {
      accountId,
      displayName: account.displayName,
      canModerate,
      reconnectMessage: canModerate ? null : 'Reconnect this Page to hide or delete comments.',
      scopes: credentials.scopes || [],
    };
  }

  async list(organizationId: string, accountId: string, pageToken?: string) {
    const { client, account } = await this.open(organizationId, accountId);
    return runStudio(() => client.listFacebookContent(account.providerAccountId, pageToken));
  }

  async update(organizationId: string, accountId: string, postId: string, message: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.updateFacebookPost(postId, message));
  }

  async remove(organizationId: string, accountId: string, postId: string) {
    const { client } = await this.open(organizationId, accountId);
    await runStudio(() => client.deleteObject(postId));
    return { deleted: true };
  }

  async comments(organizationId: string, accountId: string, postId: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.listComments(postId));
  }

  async reply(organizationId: string, accountId: string, commentId: string, message: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.replyToComment(commentId, message));
  }

  async hide(organizationId: string, accountId: string, commentId: string, hidden: boolean) {
    const { credentials, client } = await this.open(organizationId, accountId);
    if (!hasScope(credentials, 'pages_manage_engagement')) {
      throw new BadRequestError('Reconnect this Page to hide or delete comments.');
    }
    return runStudio(() => client.hideComment(commentId, hidden));
  }

  async deleteComment(organizationId: string, accountId: string, commentId: string) {
    const { credentials, client } = await this.open(organizationId, accountId);
    if (!hasScope(credentials, 'pages_manage_engagement')) {
      throw new BadRequestError('Reconnect this Page to hide or delete comments.');
    }
    await runStudio(() => client.deleteObject(commentId));
    return { deleted: true };
  }

  async insights(organizationId: string, workspaceId: string, accountId: string, query: { postId?: string; refresh?: string }) {
    const { client, account } = await this.open(organizationId, accountId);
    return cachedStudioReport({
      organizationId,
      workspaceId,
      accountId,
      provider: 'facebook',
      cacheKey: query.postId ? `post:${query.postId}` : 'page',
      refresh: query.refresh === '1',
      load: () =>
        runStudio(async () => {
          const data = query.postId
            ? await client.postInsights(query.postId)
            : await client.pageInsights(account.providerAccountId);
          return { rows: data.data || [] };
        }),
    });
  }
}

export class InstagramStudioService {
  private async open(organizationId: string, accountId: string) {
    const session = await loadStudioSession({ organizationId, accountId, provider: 'instagram' });
    const adapter = providerRegistry.get('instagram') as MetaProviderAdapter;
    return { ...session, client: new MetaStudioClient(session.credentials.accessToken, adapter.graphBaseUrl()) };
  }

  async capabilities(organizationId: string, accountId: string) {
    const { account, credentials } = await this.open(organizationId, accountId);
    return { accountId, displayName: account.displayName, scopes: credentials.scopes || [] };
  }

  async list(organizationId: string, accountId: string, pageToken?: string) {
    const { client, account } = await this.open(organizationId, accountId);
    return runStudio(() => client.listInstagramMedia(account.providerAccountId, pageToken));
  }

  async remove(organizationId: string, accountId: string, mediaId: string) {
    const { client } = await this.open(organizationId, accountId);
    await runStudio(() => client.deleteObject(mediaId));
    return { deleted: true };
  }

  async updateCaption(organizationId: string, accountId: string, mediaId: string, caption: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.updateInstagramCaption(mediaId, caption));
  }

  async comments(organizationId: string, accountId: string, mediaId: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.listComments(mediaId, true));
  }

  async reply(organizationId: string, accountId: string, commentId: string, message: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.replyToComment(commentId, message, true));
  }

  async hide(organizationId: string, accountId: string, commentId: string, hidden: boolean) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.hideComment(commentId, hidden, true));
  }

  async deleteComment(organizationId: string, accountId: string, commentId: string) {
    const { client } = await this.open(organizationId, accountId);
    await runStudio(() => client.deleteObject(commentId));
    return { deleted: true };
  }

  async insights(organizationId: string, workspaceId: string, accountId: string, query: { mediaId?: string; refresh?: string }) {
    const { client, account } = await this.open(organizationId, accountId);
    return cachedStudioReport({
      organizationId,
      workspaceId,
      accountId,
      provider: 'instagram',
      cacheKey: query.mediaId ? `media:${query.mediaId}` : 'account',
      refresh: query.refresh === '1',
      load: () =>
        runStudio(async () => {
          const data = query.mediaId
            ? await client.instagramMediaInsights(query.mediaId)
            : await client.instagramInsights(account.providerAccountId);
          return { rows: data.data || [] };
        }),
    });
  }
}

export class PinterestStudioService {
  private async open(organizationId: string, accountId: string) {
    const session = await loadStudioSession({ organizationId, accountId, provider: 'pinterest' });
    return { ...session, client: new PinterestStudioClient(session.credentials.accessToken) };
  }

  async capabilities(organizationId: string, accountId: string) {
    const { account } = await this.open(organizationId, accountId);
    return { accountId, displayName: account.displayName };
  }

  async listPins(organizationId: string, accountId: string, pageToken?: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.listPins(pageToken));
  }

  async updatePin(organizationId: string, accountId: string, pinId: string, body: any) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.updatePin(pinId, body));
  }

  async deletePin(organizationId: string, accountId: string, pinId: string) {
    const { client } = await this.open(organizationId, accountId);
    await runStudio(() => client.deletePin(pinId));
    return { deleted: true };
  }

  async listBoards(organizationId: string, accountId: string, pageToken?: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.listBoards(pageToken));
  }

  async createBoard(organizationId: string, accountId: string, body: { name: string; description?: string; privacy?: string }) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.createBoard(body));
  }

  async updateBoard(organizationId: string, accountId: string, boardId: string, body: any) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.updateBoard(boardId, body));
  }

  async deleteBoard(organizationId: string, accountId: string, boardId: string) {
    const { client } = await this.open(organizationId, accountId);
    await runStudio(() => client.deleteBoard(boardId));
    return { deleted: true };
  }

  async analytics(
    organizationId: string,
    workspaceId: string,
    accountId: string,
    query: { startDate?: string; endDate?: string; pinId?: string; refresh?: string }
  ) {
    const { client } = await this.open(organizationId, accountId);
    const dates = range(query.startDate, query.endDate);
    return cachedStudioReport({
      organizationId,
      workspaceId,
      accountId,
      provider: 'pinterest',
      cacheKey: query.pinId ? `pin:${query.pinId}:${dates.startDate}:${dates.endDate}` : `${dates.startDate}:${dates.endDate}`,
      refresh: query.refresh === '1',
      load: () =>
        runStudio(async () => {
          const report = query.pinId
            ? await client.pinAnalytics(query.pinId, dates.startDate, dates.endDate)
            : await client.analytics(dates.startDate, dates.endDate);
          return { ...report, ...dates, pinId: query.pinId || null };
        }),
    });
  }
}

export class LinkedInStudioService {
  private async open(organizationId: string, accountId: string) {
    const session = await loadStudioSession({ organizationId, accountId, provider: 'linkedin' });
    return { ...session, client: new LinkedInStudioClient(session.credentials.accessToken) };
  }

  async capabilities(organizationId: string, accountId: string) {
    const { account, credentials } = await this.open(organizationId, accountId);
    const organization = account.providerAccountType === 'linkedin_organization';
    const canRead = hasScope(credentials, 'r_organization_social') || hasScope(credentials, 'w_organization_social');
    return {
      accountId,
      displayName: account.displayName,
      organization: organization && canRead,
      reconnectMessage:
        organization && !canRead
          ? 'Reconnect this organization to read posts and statistics.'
          : organization
            ? null
            : 'LinkedIn Studio manages organization pages. Personal profiles do not have a post library on this API.',
    };
  }

  private authorUrn(account: { providerAccountId: string; providerAccountType: string; metadata?: any }) {
    if (account.providerAccountType !== 'linkedin_organization') {
      throw new BadRequestError('LinkedIn Studio manages organization pages.');
    }
    return account.metadata?.urn || `urn:li:organization:${account.providerAccountId}`;
  }

  async list(organizationId: string, accountId: string) {
    const { client, account, credentials } = await this.open(organizationId, accountId);
    if (!hasScope(credentials, 'r_organization_social') && !hasScope(credentials, 'w_organization_social')) {
      throw new BadRequestError('Reconnect this organization to read posts.');
    }
    return runStudio(async () => ({ items: await client.listPosts(this.authorUrn(account)) }));
  }

  async remove(organizationId: string, accountId: string, postId: string) {
    const { client } = await this.open(organizationId, accountId);
    await runStudio(() => client.deletePost(postId));
    return { deleted: true };
  }

  async comments(organizationId: string, accountId: string, postId: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.listComments(postId));
  }

  async reply(organizationId: string, accountId: string, postId: string, text: string) {
    const { client, account } = await this.open(organizationId, accountId);
    return runStudio(() => client.reply(postId, this.authorUrn(account), text));
  }

  async insights(organizationId: string, workspaceId: string, accountId: string, refresh?: string) {
    const { client, account } = await this.open(organizationId, accountId);
    const urn = this.authorUrn(account);
    return cachedStudioReport({
      organizationId,
      workspaceId,
      accountId,
      provider: 'linkedin',
      cacheKey: 'share-statistics',
      refresh: refresh === '1',
      load: () => runStudio(async () => ({ report: await client.shareStatistics(urn) })),
    });
  }
}

export class XStudioService {
  private async open(organizationId: string, accountId: string) {
    const session = await loadStudioSession({ organizationId, accountId, provider: ['x', 'twitter'] });
    return { ...session, client: new XStudioClient(session.credentials.accessToken) };
  }

  async capabilities(organizationId: string, accountId: string) {
    const { account } = await this.open(organizationId, accountId);
    return { accountId, displayName: account.displayName };
  }

  async list(organizationId: string, accountId: string, pageToken?: string) {
    const { client, account } = await this.open(organizationId, accountId);
    // Each post returned is a paid X read, counted against the plan's allowance.
    return runStudio(() => meteredXRead(organizationId, () => client.listPosts(account.providerAccountId, pageToken), (r) => r.items?.length || 0));
  }

  async remove(organizationId: string, accountId: string, postId: string) {
    const { client } = await this.open(organizationId, accountId);
    await runStudio(() => client.deletePost(postId));
    return { deleted: true };
  }

  async reply(organizationId: string, accountId: string, postId: string, text: string) {
    const { credentials, account } = await this.open(organizationId, accountId);
    const adapter = providerRegistry.get('x');
    if (!adapter.sendReply) throw new BadRequestError('X replies are unavailable for this connection.');
    try {
      return await adapter.sendReply({
        credentials,
        account: {
          id: account._id.toString(),
          providerAccountId: account.providerAccountId,
          providerAccountType: account.providerAccountType,
          username: account.username,
          displayName: account.displayName,
        },
        providerConversationId: postId,
        text,
      });
    } catch (error: any) {
      const status = Number(error.status);
      throw new StudioApiError(error.message || 'X reply failed', status >= 400 && status < 500 ? status : 502, error.data);
    }
  }
}

export class TikTokStudioService {
  private async open(organizationId: string, accountId: string) {
    const session = await loadStudioSession({ organizationId, accountId, provider: 'tiktok' });
    return { ...session, client: new TikTokStudioClient(session.credentials.accessToken) };
  }

  async capabilities(organizationId: string, accountId: string) {
    const { account, credentials } = await this.open(organizationId, accountId);
    const videos = hasScope(credentials, 'video.list');
    return {
      accountId,
      displayName: account.displayName,
      videos,
      comments: hasScope(credentials, 'comment.list'),
      reconnectMessage: videos ? null : 'Reconnect TikTok so the video library can load.',
    };
  }

  async list(organizationId: string, accountId: string, pageToken?: string) {
    const { client, credentials } = await this.open(organizationId, accountId);
    if (!hasScope(credentials, 'video.list')) throw new BadRequestError('Reconnect TikTok so the video library can load.');
    return runStudio(() => client.listVideos(pageToken));
  }

  async comments(organizationId: string, accountId: string, videoId: string) {
    const { client, credentials } = await this.open(organizationId, accountId);
    if (!hasScope(credentials, 'comment.list')) {
      throw new BadRequestError('TikTok comments are unavailable until comment.list is granted.');
    }
    return runStudio(() => client.listComments(videoId));
  }

  async reply(organizationId: string, accountId: string, commentId: string, message: string, videoId: string) {
    const { client, credentials } = await this.open(organizationId, accountId);
    if (!hasScope(credentials, 'comment.list')) {
      throw new BadRequestError('TikTok replies are unavailable until comment.list is granted.');
    }
    if (!videoId) throw new BadRequestError('TikTok needs the video this comment belongs to.');
    if (!message?.trim()) throw new BadRequestError('Enter a reply.');
    return runStudio(() => client.replyToComment(videoId, commentId, message.trim()));
  }
}

export class ThreadsStudioService {
  private async open(organizationId: string, accountId: string) {
    const session = await loadStudioSession({ organizationId, accountId, provider: 'threads' });
    return { ...session, client: new ThreadsStudioClient(session.credentials.accessToken) };
  }

  async capabilities(organizationId: string, accountId: string) {
    const { account, credentials } = await this.open(organizationId, accountId);
    return {
      accountId,
      displayName: account.displayName,
      insights: hasScope(credentials, 'threads_manage_insights'),
    };
  }

  async list(organizationId: string, accountId: string, pageToken?: string) {
    const { client, account } = await this.open(organizationId, accountId);
    return runStudio(() => client.listPosts(account.providerAccountId, pageToken));
  }

  async remove(organizationId: string, accountId: string, postId: string) {
    const { client } = await this.open(organizationId, accountId);
    await runStudio(() => client.deletePost(postId));
    return { deleted: true };
  }

  async replies(organizationId: string, accountId: string, postId: string) {
    const { client } = await this.open(organizationId, accountId);
    return runStudio(() => client.listReplies(postId));
  }

  async reply(organizationId: string, accountId: string, postId: string, text: string) {
    const { client, account } = await this.open(organizationId, accountId);
    return runStudio(() => client.reply(account.providerAccountId, postId, text));
  }

  async insights(organizationId: string, workspaceId: string, accountId: string, query: { postId?: string; refresh?: string }) {
    const { client, account, credentials } = await this.open(organizationId, accountId);
    if (!hasScope(credentials, 'threads_manage_insights')) {
      throw new BadRequestError('Reconnect Threads to view insights.');
    }
    return cachedStudioReport({
      organizationId,
      workspaceId,
      accountId,
      provider: 'threads',
      cacheKey: query.postId ? `post:${query.postId}` : 'user',
      refresh: query.refresh === '1',
      load: () =>
        runStudio(async () => {
          const data = query.postId ? await client.postInsights(query.postId) : await client.userInsights(account.providerAccountId);
          return { rows: data.data || [] };
        }),
    });
  }
}

export const facebookStudio = new FacebookStudioService();
export const instagramStudio = new InstagramStudioService();
export const pinterestStudio = new PinterestStudioService();
export const linkedinStudio = new LinkedInStudioService();
export const xStudio = new XStudioService();
export const tiktokStudio = new TikTokStudioService();
export const threadsStudio = new ThreadsStudioService();
