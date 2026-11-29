import { BaseSocialProviderAdapter } from '../../core/provider.adapter';
import type { ProviderBaseConfig, ProviderInfo } from '../../core/provider.types';
import type { OAuthAuthorizationParams, OAuthCallbackParams, OAuthTokens } from '../../core/oauth.types';
import type { DiscoverAccountsParams, DiscoveryResult } from '../../core/discovery.types';
import type { RawCredentials } from '../../core/credential.types';
import { resolveAccountCapabilities } from '../../core/provider.capabilities';
import { SocialOAuthFailedError } from '../../core/errors';
import { categorizeHttpStatus, publishFailure, readJson } from '../../core/provider-http';
import type {
  ListRecentCommentsInput,
  ProviderInboxComment,
  PublishInput,
  PublishResult,
  SendReplyInput,
  SendReplyResult,
} from '../../core/publishing.types';
import { RedditClient } from './reddit-client';

const SCOPES = ['identity', 'submit', 'edit', 'history', 'privatemessages', 'read', 'vote', 'mysubreddits', 'modposts'];

export class RedditProviderAdapter extends BaseSocialProviderAdapter<ProviderBaseConfig> {
  constructor(config?: ProviderBaseConfig) {
    super('reddit', 'Reddit', config);
  }

  getInfo(): ProviderInfo {
    return {
      provider: 'reddit',
      displayName: 'Reddit',
      description: 'Connect Reddit to submit posts, comment, vote, and moderate subreddits you already moderate.',
      authMethod: 'oauth2',
      supportedAccountTypes: ['reddit_user'],
      features: { publishing: true, analytics: true, webhooks: false, tokenRefresh: true, accountDiscovery: true },
      documentationUrl: 'https://www.reddit.com/dev/api/',
    };
  }

  async getAuthorizationUrl(params: OAuthAuthorizationParams): Promise<string> {
    const query = new URLSearchParams({
      client_id: this.config?.clientId || '',
      response_type: 'code',
      state: params.state,
      redirect_uri: params.redirectUri || this.config?.redirectUri || '',
      duration: 'permanent',
      scope: (params.scopes?.length ? params.scopes : SCOPES).join(' '),
    });
    return `https://www.reddit.com/api/v1/authorize?${query.toString()}`;
  }

  async exchangeAuthorizationCode(params: OAuthCallbackParams): Promise<OAuthTokens> {
    const data = await tokenRequest(this.config?.clientId || '', this.config?.clientSecret || '', {
      grant_type: 'authorization_code',
      code: params.code,
      redirect_uri: params.redirectUri || this.config?.redirectUri || '',
    });
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
      scope: data.scope,
    };
  }

  async discoverAccounts(params: DiscoverAccountsParams): Promise<DiscoveryResult> {
    const me = await new RedditClient(params.credentials.accessToken).me();
    const scopes = params.credentials.scopes || SCOPES;
    return {
      accounts: [{
        provider: 'reddit',
        providerAccountId: me.id || me.name,
        providerAccountType: 'reddit_user',
        username: me.name,
        displayName: me.subreddit?.title || me.name,
        profilePictureUrl: me.icon_img || me.snoovatar_img || null,
        profileUrl: `https://www.reddit.com/user/${me.name}`,
        metadata: { username: me.name },
        capabilities: resolveAccountCapabilities('reddit', 'reddit_user', scopes),
      }],
      primaryCredentials: params.credentials,
    };
  }

  async refreshCredentials(credentials: RawCredentials): Promise<RawCredentials> {
    if (!credentials.refreshToken) throw new SocialOAuthFailedError('Reddit refresh token is missing');
    const data = await tokenRequest(this.config?.clientId || '', this.config?.clientSecret || '', {
      grant_type: 'refresh_token',
      refresh_token: credentials.refreshToken,
    });
    return {
      ...credentials,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || credentials.refreshToken,
      expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : credentials.expiresAt,
    };
  }

  async validateCredentials(credentials: RawCredentials) {
    try {
      await new RedditClient(credentials.accessToken).me();
      return { isValid: true };
    } catch (error: any) {
      return { isValid: false, error: error.message };
    }
  }

  async publish(input: PublishInput): Promise<PublishResult> {
    const subreddit = String(input.providerOptions.subreddit || '').replace(/^r\//, '');
    if (!subreddit) return publishFailure('REDDIT_SUBREDDIT', 'Choose a subreddit before publishing.', 'validation');
    const title = String(input.providerOptions.title || input.content.text.split('\n')[0] || '').slice(0, 300);
    if (!title) return publishFailure('REDDIT_TITLE', 'Reddit needs a title.', 'validation');
    try {
      const client = new RedditClient(input.credentials.accessToken);
      const images = input.media.filter((item) => item.mediaType === 'image');
      const video = input.media.find((item) => item.mediaType === 'video');
      const fields: Record<string, string> = {
        sr: subreddit,
        title,
        api_type: 'json',
        resubmit: 'true',
      };
      if (images.length > 1) {
        const ids = [];
        for (const image of images) ids.push(await client.uploadImage(image.url, image.mimeType));
        fields.kind = 'gallery';
        fields.items = JSON.stringify(ids.map((media_id) => ({ media_id, caption: '', outbound_url: input.content.linkUrl || '' })));
      } else if (images.length === 1) {
        fields.kind = 'image';
        fields.url = images[0].url;
      } else if (video) {
        fields.kind = 'video';
        fields.url = video.url;
      } else if (input.content.linkUrl) {
        fields.kind = 'link';
        fields.url = input.content.linkUrl;
      } else {
        fields.kind = 'self';
        fields.text = input.content.text;
      }
      const data = await client.form('/api/submit', fields);
      const errors = data.json?.errors || [];
      if (errors.length) {
        return publishFailure('REDDIT_SUBMIT', errors.map((row: any[]) => row.slice(1).join(' ')).join('; '), 'provider_rejected', data);
      }
      const url = data.json?.data?.url || null;
      const id = data.json?.data?.name || data.json?.data?.id || null;
      return { success: true, providerPublicationId: id, providerPublicationUrl: url };
    } catch (error: any) {
      return publishFailure('REDDIT_SUBMIT', error.message || 'Reddit submit failed', categorizeHttpStatus(error.status || 500), error.details);
    }
  }

  async sendReply(input: SendReplyInput): Promise<SendReplyResult> {
    const data = await new RedditClient(input.credentials.accessToken).form('/api/comment', {
      thing_id: input.providerConversationId,
      text: input.text,
      api_type: 'json',
    });
    const errors = data.json?.errors || [];
    if (errors.length) throw new Error(errors.map((row: any[]) => row[1]).join('; '));
    return { providerMessageId: data.json?.data?.things?.[0]?.data?.name || input.providerConversationId };
  }

  async listRecentComments(input: ListRecentCommentsInput): Promise<ProviderInboxComment[]> {
    const rows = await new RedditClient(input.credentials.accessToken).inbox();
    return rows.map((row: any) => ({
      provider: 'reddit',
      providerAccountId: input.account.providerAccountId,
      providerConversationId: row.data?.name,
      providerMessageId: row.data?.name,
      customer: {
        id: row.data?.author || row.data?.name,
        name: row.data?.author || 'reddit',
        handle: row.data?.author || '',
      },
      text: row.data?.body || row.data?.subject || '',
      sentAt: new Date((row.data?.created_utc || Date.now() / 1000) * 1000),
    }));
  }
}

async function tokenRequest(clientId: string, clientSecret: string, fields: Record<string, string>) {
  const response = await fetch('https://www.reddit.com/api/v1/access_token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'web:voxera:1.0',
    },
    body: new URLSearchParams(fields),
  });
  const data = await readJson(response);
  if (!response.ok || data.error) {
    throw new SocialOAuthFailedError(data.error || data.message || 'Reddit token request failed');
  }
  return data;
}
