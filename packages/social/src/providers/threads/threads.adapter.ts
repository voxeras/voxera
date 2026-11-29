import { BaseSocialProviderAdapter } from '../../core/provider.adapter';
import type { ProviderBaseConfig, ProviderInfo } from '../../core/provider.types';
import type { OAuthAuthorizationParams, OAuthCallbackParams, OAuthTokens } from '../../core/oauth.types';
import type { DiscoverAccountsParams, DiscoveryResult } from '../../core/discovery.types';
import type { RawCredentials } from '../../core/credential.types';
import type { DiscoveredSocialAccount } from '../../core/account.types';
import { resolveAccountCapabilities } from '../../core/provider.capabilities';
import { SocialOAuthFailedError, SocialCredentialExpiredError } from '../../core/errors';
import { categorizeHttpStatus, publishFailure, readJson } from '../../core/provider-http';
import type {
  FetchPostInsightsInput,
  ListRecentCommentsInput,
  PostInsights,
  ProviderInboxComment,
  PublishInput,
  PublishResult,
  SendReplyInput,
  SendReplyResult,
} from '../../core/publishing.types';
import { ThreadsStudioClient } from './threads-client';

export class ThreadsProviderAdapter extends BaseSocialProviderAdapter<ProviderBaseConfig> {
  constructor(config?: ProviderBaseConfig) {
    super('threads', 'Threads', config);
  }

  getInfo(): ProviderInfo {
    return {
      provider: 'threads',
      displayName: this.displayName,
      description: 'Connect Threads accounts for text, image, video, and carousel publishing',
      authMethod: 'oauth2',
      supportedAccountTypes: ['threads_user'],
      features: {
        publishing: true,
        analytics: true,
        webhooks: true,
        tokenRefresh: true,
        accountDiscovery: true,
      },
      documentationUrl: 'https://developers.facebook.com/docs/threads',
    };
  }

  async getAuthorizationUrl(params: OAuthAuthorizationParams): Promise<string> {
    const clientId = this.config?.clientId || '';
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';
    const defaultScopes = [
      'threads_basic',
      'threads_content_publish',
      'threads_read_replies',
      'threads_manage_replies',
      'threads_manage_insights',
    ];
    const scopes = params.scopes?.length ? params.scopes : defaultScopes;

    const query = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: scopes.join(','),
      response_type: 'code',
      state: params.state,
    });

    return `https://threads.net/oauth/authorize?${query.toString()}`;
  }

  async exchangeAuthorizationCode(params: OAuthCallbackParams): Promise<OAuthTokens> {
    const clientId = this.config?.clientId || '';
    const clientSecret = this.config?.clientSecret || '';
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';

    try {
      // 1. Short-lived token exchange
      const res = await fetch('https://graph.threads.net/oauth/access_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
          code: params.code,
        }).toString(),
      });

      const data: any = await res.json();

      if (!res.ok || data.error) {
        throw new SocialOAuthFailedError(
          data.error_message || data.error?.message || 'Threads code exchange failed',
          data
        );
      }

      // 2. Exchange for 60-day long-lived token
      const longLivedRes = await fetch(
        `https://graph.threads.net/access_token?grant_type=th_exchange_token&client_secret=${clientSecret}&access_token=${data.access_token}`
      );
      const longLivedData: any = await longLivedRes.json();

      const finalToken: any =
        longLivedRes.ok && longLivedData.access_token ? longLivedData : data;

      return {
        accessToken: finalToken.access_token,
        expiresIn: finalToken.expires_in || 5184000,
        tokenType: 'bearer',
        rawResponse: finalToken,
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'Threads OAuth network error', error);
    }
  }

  async discoverAccounts(params: DiscoverAccountsParams): Promise<DiscoveryResult> {
    const accessToken = params.credentials.accessToken;

    try {
      const res = await fetch(
        `https://graph.threads.net/v1.0/me?fields=id,username,name,threads_profile_picture_url,threads_biography&access_token=${accessToken}`
      );

      const data: any = await res.json();

      if (!res.ok || data.error) {
        throw new SocialOAuthFailedError('Failed to discover Threads profile', data);
      }

      const account: DiscoveredSocialAccount = {
        provider: 'threads',
        providerAccountId: data.id,
        providerAccountType: 'threads_user',
        username: data.username || data.id,
        displayName: data.name || data.username || 'Threads User',
        profilePictureUrl: data.threads_profile_picture_url || null,
        profileUrl: `https://threads.net/@${data.username || ''}`,
        metadata: {
          biography: data.threads_biography,
        },
        capabilities: resolveAccountCapabilities(
          'threads',
          'threads_user',
          params.requestedScopes
        ),
      };

      return {
        accounts: [account],
        primaryCredentials: params.credentials,
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'Threads account discovery failed', error);
    }
  }

  async refreshCredentials(credentials: RawCredentials): Promise<RawCredentials> {
    try {
      const res = await fetch(
        `https://graph.threads.net/refresh_access_token?grant_type=th_refresh_token&access_token=${credentials.accessToken}`
      );
      const data: any = await res.json();

      if (!res.ok || data.error) {
        throw new SocialCredentialExpiredError(
          data.error?.message || 'Threads token refresh failed',
          data
        );
      }

      const expiresIn = data.expires_in || 5184000;
      return {
        ...credentials,
        accessToken: data.access_token,
        expiresAt: new Date(Date.now() + expiresIn * 1000),
        refreshAfter: new Date(Date.now() + (expiresIn - 86400 * 7) * 1000),
      };
    } catch (error: any) {
      throw new SocialCredentialExpiredError(error.message || 'Threads token refresh failed');
    }
  }

  async validateCredentials(
    credentials: RawCredentials
  ): Promise<{ isValid: boolean; error?: string }> {
    try {
      const res = await fetch(
        `https://graph.threads.net/v1.0/me?fields=id&access_token=${credentials.accessToken}`
      );
      return { isValid: res.ok, error: res.ok ? undefined : 'Threads token is invalid' };
    } catch (error: any) {
      return { isValid: false, error: error.message };
    }
  }

  async publish(input: PublishInput): Promise<PublishResult> {
    try {
      const params: Record<string, string> = {
        media_type: input.media?.[0]?.url ? 'IMAGE' : 'TEXT',
        text: input.content.text,
        access_token: input.credentials.accessToken,
      };
      if (input.media?.[0]?.url) params.image_url = input.media[0].url;

      const createRes = await fetch(
        `https://graph.threads.net/v1.0/${input.account.providerAccountId}/threads`,
        { method: 'POST', body: new URLSearchParams(params) }
      );
      const created = await readJson(createRes);
      if (!createRes.ok) {
        return publishFailure(
          'THREADS_PUBLISH_FAILED',
          created.error?.message || 'Threads container create failed',
          categorizeHttpStatus(createRes.status),
          created
        );
      }

      const publishRes = await fetch(
        `https://graph.threads.net/v1.0/${input.account.providerAccountId}/threads_publish`,
        {
          method: 'POST',
          body: new URLSearchParams({
            creation_id: created.id,
            access_token: input.credentials.accessToken,
          }),
        }
      );
      const published = await readJson(publishRes);
      if (!publishRes.ok) {
        return publishFailure(
          'THREADS_PUBLISH_FAILED',
          published.error?.message || 'Threads publish failed',
          categorizeHttpStatus(publishRes.status),
          published
        );
      }

      return {
        success: true,
        providerPublicationId: published.id,
        providerPublicationUrl: `https://www.threads.net/@${input.account.username || 'user'}/post/${published.id}`,
        executionPlan: [
          { step: 'create_threads_container', status: 'completed', providerStepId: created.id },
          { step: 'publish_threads_container', status: 'completed', providerStepId: published.id },
        ],
      };
    } catch (error: any) {
      return publishFailure('THREADS_PUBLISH_FAILED', error.message, 'transient', error);
    }
  }

  async sendReply(input: SendReplyInput): Promise<SendReplyResult> {
    const client = new ThreadsStudioClient(input.credentials.accessToken);
    const published = await client.reply(input.account.providerAccountId, input.providerConversationId, input.text);
    return { providerMessageId: String(published.id || input.providerConversationId) };
  }

  async fetchPostInsights(input: FetchPostInsightsInput): Promise<PostInsights> {
    const client = new ThreadsStudioClient(input.credentials.accessToken);
    const data = await client.postInsights(input.providerPublicationId);
    const raw: Record<string, number> = {};
    for (const item of data.data || []) {
      const value = Number(item.values?.[0]?.value ?? item.total_value?.value ?? 0);
      raw[String(item.name)] = value;
    }
    return {
      provider: 'threads',
      providerPublicationId: input.providerPublicationId,
      fetchedAt: new Date().toISOString(),
      reach: raw.views,
      likes: raw.likes,
      comments: raw.replies,
      shares: (raw.reposts || 0) + (raw.quotes || 0),
      engagements: (raw.likes || 0) + (raw.replies || 0),
      raw,
    };
  }

  async listRecentComments(input: ListRecentCommentsInput): Promise<ProviderInboxComment[]> {
    const client = new ThreadsStudioClient(input.credentials.accessToken);
    const listed = await client.listPosts(input.account.providerAccountId);
    const comments: ProviderInboxComment[] = [];
    for (const post of listed.items.slice(0, 10)) {
      try {
        const rows = await client.listReplies(post.id);
        for (const row of rows) {
          if (!row.id || !row.text) continue;
          comments.push({
            provider: 'threads',
            providerAccountId: input.account.providerAccountId,
            providerConversationId: `comment:${row.id}`,
            providerMessageId: row.id,
            customer: { id: row.author || 'unknown', name: row.author || 'Threads user', handle: row.author || 'threads' },
            text: row.text,
            sentAt: row.createdAt ? new Date(row.createdAt) : new Date(),
            metadata: { kind: 'comment', postId: post.id },
          });
        }
      } catch {
        continue;
      }
    }
    return comments;
  }
}
