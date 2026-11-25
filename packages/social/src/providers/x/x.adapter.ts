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
  PostInsights,
  PublishInput,
  PublishResult,
  SendReplyInput,
  SendReplyResult,
} from '../../core/publishing.types';

export class XProviderAdapter extends BaseSocialProviderAdapter<ProviderBaseConfig> {
  constructor(config?: ProviderBaseConfig) {
    super('x', 'X (formerly Twitter)', config);
  }

  getInfo(): ProviderInfo {
    return {
      provider: 'x',
      displayName: this.displayName,
      description: 'Connect X accounts for posting, threads, mentions, and analytics',
      authMethod: 'oauth2',
      supportedAccountTypes: ['x_user'],
      features: {
        publishing: true,
        analytics: true,
        webhooks: true,
        tokenRefresh: true,
        accountDiscovery: true,
      },
      documentationUrl: 'https://developer.x.com/en/docs',
    };
  }

  async getAuthorizationUrl(params: OAuthAuthorizationParams): Promise<string> {
    const clientId = this.config?.clientId || '';
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';
    const defaultScopes = ['tweet.read', 'tweet.write', 'users.read', 'offline.access'];
    const scopes = params.scopes?.length ? params.scopes : defaultScopes;

    const query = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: scopes.join(' '),
      state: params.state,
      code_challenge: params.codeChallenge || '',
      code_challenge_method: params.codeChallengeMethod || 'S256',
    });

    return `https://twitter.com/i/oauth2/authorize?${query.toString()}`;
  }

  async exchangeAuthorizationCode(params: OAuthCallbackParams): Promise<OAuthTokens> {
    const clientId = this.config?.clientId || '';
    const clientSecret = this.config?.clientSecret || '';
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';

    const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

    const bodyParams: Record<string, string> = {
      code: params.code,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
      code_verifier: params.codeVerifier || '',
    };

    try {
      const res = await fetch('https://api.twitter.com/2/oauth2/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${authHeader}`,
        },
        body: new URLSearchParams(bodyParams).toString(),
      });

      const data: any = await res.json();

      if (!res.ok || data.error) {
        throw new SocialOAuthFailedError(
          data.error_description || data.error || 'X OAuth code exchange failed',
          data
        );
      }

      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token || null,
        expiresIn: data.expires_in || 7200,
        tokenType: data.token_type || 'bearer',
        scope: data.scope,
        rawResponse: data,
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'X OAuth network failure', error);
    }
  }

  async discoverAccounts(params: DiscoverAccountsParams): Promise<DiscoveryResult> {
    const accessToken = params.credentials.accessToken;

    try {
      const res = await fetch(
        'https://api.twitter.com/2/users/me?user.fields=profile_image_url,description,public_metrics,verified',
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      const data: any = await res.json();

      if (!res.ok || !data.data) {
        throw new SocialOAuthFailedError('Failed to retrieve X account profile', data);
      }

      const u = data.data;
      const account: DiscoveredSocialAccount = {
        provider: 'x',
        providerAccountId: u.id,
        providerAccountType: 'x_user',
        username: u.username,
        displayName: u.name,
        profilePictureUrl: u.profile_image_url || null,
        profileUrl: `https://x.com/${u.username}`,
        metadata: {
          description: u.description,
          metrics: u.public_metrics,
          verified: u.verified,
        },
        capabilities: resolveAccountCapabilities('x', 'x_user', params.requestedScopes),
      };

      return {
        accounts: [account],
        primaryCredentials: params.credentials,
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'X account discovery failed', error);
    }
  }

  async refreshCredentials(credentials: RawCredentials): Promise<RawCredentials> {
    if (!credentials.refreshToken) {
      throw new SocialCredentialExpiredError('X token refresh requires a refresh token');
    }

    const clientId = this.config?.clientId || '';
    const clientSecret = this.config?.clientSecret || '';
    const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

    try {
      const res = await fetch('https://api.twitter.com/2/oauth2/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${authHeader}`,
        },
        body: new URLSearchParams({
          refresh_token: credentials.refreshToken,
          grant_type: 'refresh_token',
        }).toString(),
      });

      const data: any = await res.json();

      if (!res.ok || data.error) {
        throw new SocialCredentialExpiredError(
          data.error_description || 'X token refresh failed',
          data
        );
      }

      const expiresIn = data.expires_in || 7200;
      return {
        ...credentials,
        accessToken: data.access_token,
        refreshToken: data.refresh_token || credentials.refreshToken,
        expiresAt: new Date(Date.now() + expiresIn * 1000),
        refreshAfter: new Date(Date.now() + (expiresIn - 600) * 1000),
      };
    } catch (error: any) {
      throw new SocialCredentialExpiredError(error.message || 'X token refresh failed');
    }
  }

  async validateCredentials(
    credentials: RawCredentials
  ): Promise<{ isValid: boolean; error?: string }> {
    try {
      const res = await fetch('https://api.twitter.com/2/users/me', {
        headers: { Authorization: `Bearer ${credentials.accessToken}` },
      });
      return { isValid: res.ok, error: res.ok ? undefined : 'X credentials invalid or revoked' };
    } catch (error: any) {
      return { isValid: false, error: error.message };
    }
  }

  async publish(input: PublishInput): Promise<PublishResult> {
    const executionPlan: PublishResult['executionPlan'] = [];
    try {
      const root = await this.postTweet(input.credentials.accessToken, input.content.text, undefined);
      executionPlan.push({
        step: 'publish_root_tweet',
        status: 'completed',
        providerStepId: root.id,
      });

      let lastId = root.id;
      const thread = [...(input.thread || [])].sort((a, b) => a.position - b.position);
      for (let i = 0; i < thread.length; i += 1) {
        const item = await this.postTweet(input.credentials.accessToken, thread[i].text, lastId);
        executionPlan.push({
          step: `publish_thread_item_${i + 1}`,
          status: 'completed',
          providerStepId: item.id,
        });
        lastId = item.id;
      }

      return {
        success: true,
        providerPublicationId: root.id,
        providerPublicationUrl: `https://x.com/${input.account.username || 'i'}/status/${root.id}`,
        executionPlan,
      };
    } catch (error: any) {
      return publishFailure(
        'X_PUBLISH_FAILED',
        error.message || 'X publish failed',
        error.status ? categorizeHttpStatus(error.status) : 'transient',
        error.data
      );
    }
  }

  async sendReply(input: SendReplyInput): Promise<SendReplyResult> {
    const tweet = await this.postTweet(
      input.credentials.accessToken,
      input.text,
      input.providerConversationId
    );
    return { providerMessageId: tweet.id };
  }

  private async postTweet(accessToken: string, text: string, replyTo?: string) {
    const body: Record<string, unknown> = { text };
    if (replyTo) body.reply = { in_reply_to_tweet_id: replyTo };

    const res = await fetch('https://api.twitter.com/2/tweets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const data = await readJson(res);
    if (!res.ok || data.errors) {
      const error: any = new Error(data.detail || data.errors?.[0]?.message || 'X tweet failed');
      error.status = res.status;
      error.data = data;
      throw error;
    }
    return { id: data.data?.id as string };
  }

  async fetchPostInsights(input: FetchPostInsightsInput): Promise<PostInsights> {
    const res = await fetch(
      `https://api.twitter.com/2/tweets/${encodeURIComponent(input.providerPublicationId)}?tweet.fields=public_metrics`,
      { headers: { Authorization: `Bearer ${input.credentials.accessToken}` } }
    );
    const data = await readJson(res);
    if (!res.ok) {
      throw new Error(data.detail || data.title || 'X did not return post results');
    }
    const metrics = data.data?.public_metrics || {};
    const likes = Number(metrics.like_count || 0);
    const comments = Number(metrics.reply_count || 0);
    const impressions = Number(metrics.impression_count || 0);
    return {
      provider: 'x',
      providerPublicationId: input.providerPublicationId,
      fetchedAt: new Date().toISOString(),
      impressions,
      reach: impressions,
      likes,
      comments,
      shares: Number(metrics.retweet_count || 0) + Number(metrics.quote_count || 0),
      engagements: likes + comments,
      raw: {
        likes,
        comments,
        impressions,
        retweets: Number(metrics.retweet_count || 0),
      },
    };
  }
}
