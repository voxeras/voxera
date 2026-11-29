import { BaseSocialProviderAdapter } from '../../core/provider.adapter';
import type { ProviderBaseConfig, ProviderInfo } from '../../core/provider.types';
import type { OAuthAuthorizationParams, OAuthCallbackParams, OAuthTokens } from '../../core/oauth.types';
import type { DiscoverAccountsParams, DiscoveryResult } from '../../core/discovery.types';
import type { RawCredentials } from '../../core/credential.types';
import type { DiscoveredSocialAccount } from '../../core/account.types';
import { resolveAccountCapabilities } from '../../core/provider.capabilities';
import { SocialOAuthFailedError, SocialCredentialExpiredError } from '../../core/errors';
import { categorizeHttpStatus, publishFailure, readJson } from '../../core/provider-http';
import type { FetchPostInsightsInput, PostInsights, PublishInput, PublishResult } from '../../core/publishing.types';
import { PinterestStudioClient } from './pinterest-client';

export class PinterestProviderAdapter extends BaseSocialProviderAdapter<ProviderBaseConfig> {
  constructor(config?: ProviderBaseConfig) {
    super('pinterest', 'Pinterest', config);
  }

  getInfo(): ProviderInfo {
    return {
      provider: 'pinterest',
      displayName: this.displayName,
      description: 'Connect Pinterest accounts and boards for visual pin publishing and analytics',
      authMethod: 'oauth2',
      supportedAccountTypes: ['pinterest_user', 'pinterest_board'],
      features: {
        publishing: true,
        analytics: true,
        webhooks: false,
        tokenRefresh: true,
        accountDiscovery: true,
      },
      documentationUrl: 'https://developers.pinterest.com/docs/api/v5/',
    };
  }

  async getAuthorizationUrl(params: OAuthAuthorizationParams): Promise<string> {
    const clientId = this.config?.clientId || '';
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';
    const defaultScopes = [
      'boards:read',
      'boards:write',
      'pins:read',
      'pins:write',
      'user_accounts:read',
    ];
    const scopes = params.scopes?.length ? params.scopes : defaultScopes;

    const query = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: scopes.join(','),
      state: params.state,
    });

    return `https://www.pinterest.com/oauth/?${query.toString()}`;
  }

  async exchangeAuthorizationCode(params: OAuthCallbackParams): Promise<OAuthTokens> {
    const clientId = this.config?.clientId || '';
    const clientSecret = this.config?.clientSecret || '';
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';
    const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

    try {
      const res = await fetch('https://api.pinterest.com/v5/oauth/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${authHeader}`,
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code: params.code,
          redirect_uri: redirectUri,
        }).toString(),
      });

      const data: any = await res.json();

      if (!res.ok || data.code) {
        throw new SocialOAuthFailedError(
          data.message || 'Pinterest authorization code exchange failed',
          data
        );
      }

      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token || null,
        expiresIn: data.expires_in || 2592000, // 30 days
        tokenType: data.token_type || 'bearer',
        scope: data.scope,
        rawResponse: data,
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'Pinterest OAuth network error', error);
    }
  }

  async discoverAccounts(params: DiscoverAccountsParams): Promise<DiscoveryResult> {
    const accessToken = params.credentials.accessToken;

    try {
      const res = await fetch('https://api.pinterest.com/v5/user_account', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      const data: any = await res.json();

      if (!res.ok || data.code) {
        throw new SocialOAuthFailedError('Failed to fetch Pinterest account profile', data);
      }

      const account: DiscoveredSocialAccount = {
        provider: 'pinterest',
        providerAccountId: data.username || data.id || 'pinterest_user',
        providerAccountType: 'pinterest_user',
        username: data.username || 'pinterest_user',
        displayName: data.business_name || data.username || 'Pinterest User',
        profilePictureUrl: data.profile_image || null,
        profileUrl: `https://pinterest.com/${data.username || ''}`,
        metadata: {
          accountType: data.account_type,
          profileImage: data.profile_image,
          websiteUrl: data.website_url,
        },
        capabilities: resolveAccountCapabilities(
          'pinterest',
          'pinterest_user',
          params.requestedScopes
        ),
      };

      return {
        accounts: [account],
        primaryCredentials: params.credentials,
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'Pinterest account discovery failed', error);
    }
  }

  async refreshCredentials(credentials: RawCredentials): Promise<RawCredentials> {
    if (!credentials.refreshToken) {
      throw new SocialCredentialExpiredError('Pinterest token refresh requires a refresh token');
    }

    const clientId = this.config?.clientId || '';
    const clientSecret = this.config?.clientSecret || '';
    const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

    try {
      const res = await fetch('https://api.pinterest.com/v5/oauth/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${authHeader}`,
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: credentials.refreshToken,
        }).toString(),
      });

      const data: any = await res.json();

      if (!res.ok || data.code) {
        throw new SocialCredentialExpiredError('Pinterest token refresh failed', data);
      }

      const expiresIn = data.expires_in || 2592000;
      return {
        ...credentials,
        accessToken: data.access_token,
        refreshToken: data.refresh_token || credentials.refreshToken,
        expiresAt: new Date(Date.now() + expiresIn * 1000),
        refreshAfter: new Date(Date.now() + (expiresIn - 86400 * 3) * 1000),
      };
    } catch (error: any) {
      throw new SocialCredentialExpiredError(error.message || 'Pinterest token refresh failed');
    }
  }

  async validateCredentials(
    credentials: RawCredentials
  ): Promise<{ isValid: boolean; error?: string }> {
    try {
      const res = await fetch('https://api.pinterest.com/v5/user_account', {
        headers: { Authorization: `Bearer ${credentials.accessToken}` },
      });
      return { isValid: res.ok, error: res.ok ? undefined : 'Pinterest token is invalid' };
    } catch (error: any) {
      return { isValid: false, error: error.message };
    }
  }

  async publish(input: PublishInput): Promise<PublishResult> {
    const image = input.media?.[0];
    const boardId = input.providerOptions.boardId as string | undefined;
    if (!image?.url || !boardId) {
      return publishFailure(
        'PINTEREST_MEDIA_REQUIRED',
        'Pinterest publishing requires boardId and an image URL',
        'validation'
      );
    }

    try {
      const res = await fetch('https://api.pinterest.com/v5/pins', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${input.credentials.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          board_id: boardId,
          title: input.content.text.slice(0, 100),
          description: input.content.text,
          media_source: { source_type: 'image_url', url: image.url },
        }),
      });
      const data = await readJson(res);
      if (!res.ok) {
        return publishFailure(
          'PINTEREST_PUBLISH_FAILED',
          data.message || 'Pinterest pin create failed',
          categorizeHttpStatus(res.status),
          data
        );
      }
      return {
        success: true,
        providerPublicationId: data.id,
        providerPublicationUrl: data.link || `https://www.pinterest.com/pin/${data.id}/`,
        executionPlan: [{ step: 'create_pin', status: 'completed', providerStepId: data.id }],
      };
    } catch (error: any) {
      return publishFailure('PINTEREST_PUBLISH_FAILED', error.message, 'transient', error);
    }
  }

  async fetchPostInsights(input: FetchPostInsightsInput): Promise<PostInsights> {
    const end = new Date().toISOString().slice(0, 10);
    const start = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    const client = new PinterestStudioClient(input.credentials.accessToken);
    const data = await client.pinAnalytics(input.providerPublicationId, start, end);
    const summary = data.all?.summary_metrics || data.summary_metrics || {};
    const impressions = Number(summary.IMPRESSION || 0);
    const saves = Number(summary.SAVE || 0);
    const clicks = Number(summary.PIN_CLICK || summary.OUTBOUND_CLICK || 0);
    return {
      provider: 'pinterest',
      providerPublicationId: input.providerPublicationId,
      fetchedAt: new Date().toISOString(),
      impressions,
      reach: impressions,
      saves,
      clicks,
      engagements: saves + clicks,
      raw: { impressions, saves, clicks },
    };
  }
}
