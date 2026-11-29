import crypto from 'crypto';
import { BaseSocialProviderAdapter } from '../../core/provider.adapter';
import type { ProviderBaseConfig, ProviderInfo, SocialProvider } from '../../core/provider.types';
import type { OAuthAuthorizationParams, OAuthCallbackParams, OAuthTokens } from '../../core/oauth.types';
import type { DiscoverAccountsParams, DiscoveryResult } from '../../core/discovery.types';
import type { RawCredentials } from '../../core/credential.types';
import type {
  WebhookVerificationParams,
  WebhookVerificationResult,
  NormalizedWebhookEvent,
} from '../../core/webhook.types';
import type { DiscoveredSocialAccount } from '../../core/account.types';
import { resolveAccountCapabilities } from '../../core/provider.capabilities';
import { SocialOAuthFailedError, SocialCredentialExpiredError } from '../../core/errors';
import type {
  ErrorCategory,
  FetchPostInsightsInput,
  ListRecentCommentsInput,
  PostInsights,
  ProviderInboxComment,
  PublishInput,
  PublishResult,
  SendReplyInput,
  SendReplyResult,
} from '../../core/publishing.types';
import { MetaStudioClient } from './meta-client';

export interface MetaProviderConfig extends Partial<ProviderBaseConfig> {
  graphApiVersion?: string;
}

export class MetaProviderAdapter extends BaseSocialProviderAdapter<MetaProviderConfig> {
  private readonly apiVersion: string;

  constructor(
    config?: MetaProviderConfig,
    provider: SocialProvider = 'meta',
    displayName: string = 'Meta (Facebook & Instagram)'
  ) {
    super(provider, displayName, config);
    this.apiVersion = config?.graphApiVersion || config?.apiVersion || 'v20.0';
  }

  private usesInstagramLogin(): boolean {
    return this.provider === 'instagram' && this.config?.useInstagramLogin === true;
  }

  graphBaseUrl(): string {
    const host = this.usesInstagramLogin() ? 'graph.instagram.com' : 'graph.facebook.com';
    return `https://${host}/${this.apiVersion}`;
  }

  getInfo(): ProviderInfo {
    return {
      provider: this.provider,
      displayName: this.displayName,
      description:
        this.provider === 'facebook'
          ? 'Connect Facebook Pages'
          : this.provider === 'instagram'
          ? 'Connect Instagram Professional and Creator accounts'
          : 'Connect Facebook Pages and Instagram Professional accounts',
      authMethod: 'oauth2',
      supportedAccountTypes:
        this.provider === 'facebook'
          ? ['facebook_page']
          : this.provider === 'instagram'
          ? ['instagram_business', 'instagram_creator']
          : ['facebook_page', 'instagram_business', 'instagram_creator'],
      features: {
        publishing: true,
        analytics: true,
        webhooks: true,
        tokenRefresh: true,
        accountDiscovery: true,
      },
      documentationUrl:
        this.provider === 'instagram'
          ? 'https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login'
          : 'https://developers.facebook.com/docs/graph-api',
    };
  }

  async getAuthorizationUrl(params: OAuthAuthorizationParams): Promise<string> {
    const clientId = this.config?.clientId || '';
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';
    const scopes = params.scopes?.length ? params.scopes : this.defaultOauthScopes();

    if (this.usesInstagramLogin()) {
      const query = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: scopes.join(','),
        state: params.state,
      });
      return `https://www.instagram.com/oauth/authorize?${query.toString()}`;
    }

    const query = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      state: params.state,
      response_type: 'code',
      scope: scopes.join(','),
    });

    return `https://www.facebook.com/${this.apiVersion}/dialog/oauth?${query.toString()}`;
  }

  async exchangeAuthorizationCode(params: OAuthCallbackParams): Promise<OAuthTokens> {
    if (this.usesInstagramLogin()) {
      return this.exchangeInstagramAuthorizationCode(params);
    }

    const clientId = this.config?.clientId || '';
    const clientSecret = this.config?.clientSecret || '';
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';

    // 1. Exchange short-lived token
    const tokenUrl = `https://graph.facebook.com/${this.apiVersion}/oauth/access_token`;
    const query = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      code: params.code,
    });

    try {
      const response = await fetch(`${tokenUrl}?${query.toString()}`);
      const data: any = await response.json();

      if (!response.ok || data.error) {
        throw new SocialOAuthFailedError(
          data.error?.message || 'Failed to exchange authorization code with Meta',
          data
        );
      }

      // 2. Exchange for long-lived 60-day token
      const longLivedQuery = new URLSearchParams({
        grant_type: 'fb_exchange_token',
        client_id: clientId,
        client_secret: clientSecret,
        fb_exchange_token: data.access_token,
      });

      const longLivedRes = await fetch(`${tokenUrl}?${longLivedQuery.toString()}`);
      const longLivedData: any = await longLivedRes.json();

      const finalToken: any = longLivedRes.ok && longLivedData.access_token ? longLivedData : data;

      return {
        accessToken: finalToken.access_token,
        expiresIn: finalToken.expires_in || 5184000, // default 60 days
        tokenType: finalToken.token_type || 'bearer',
        rawResponse: finalToken,
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'Meta OAuth network failure', error);
    }
  }

  private async exchangeInstagramAuthorizationCode(params: OAuthCallbackParams): Promise<OAuthTokens> {
    const clientId = this.config?.clientId || '';
    const clientSecret = this.config?.clientSecret || '';
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';

    try {
      const shortLivedRes = await fetch('https://api.instagram.com/oauth/access_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
          code: params.code,
        }),
      });
      const shortLivedRaw: any = await shortLivedRes.json();
      const shortLived = Array.isArray(shortLivedRaw?.data) ? shortLivedRaw.data[0] : shortLivedRaw;

      if (!shortLivedRes.ok || shortLived?.error || !shortLived?.access_token) {
        throw new SocialOAuthFailedError(
          shortLived?.error_message ||
            shortLived?.error?.message ||
            'Failed to exchange authorization code with Instagram',
          shortLivedRaw
        );
      }

      const longLivedQuery = new URLSearchParams({
        grant_type: 'ig_exchange_token',
        client_secret: clientSecret,
        access_token: shortLived.access_token,
      });
      const longLivedRes = await fetch(
        `https://graph.instagram.com/access_token?${longLivedQuery.toString()}`
      );
      const longLivedData: any = await longLivedRes.json();
      const finalToken =
        longLivedRes.ok && longLivedData.access_token ? longLivedData : shortLived;

      return {
        accessToken: finalToken.access_token,
        expiresIn: finalToken.expires_in || 5184000,
        tokenType: finalToken.token_type || 'bearer',
        rawResponse: { ...shortLived, ...finalToken },
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'Instagram OAuth network failure', error);
    }
  }

  /** The app-scoped id of the Facebook user behind a user token, or null if Graph won't say. */
  private async fetchAppScopedUserId(accessToken: string): Promise<string | null> {
    try {
      const res = await fetch(`https://graph.facebook.com/${this.apiVersion}/me?fields=id&access_token=${encodeURIComponent(accessToken)}`);
      const data: any = await res.json();
      return res.ok && typeof data?.id === 'string' ? data.id : null;
    } catch {
      return null;
    }
  }

  async discoverAccounts(params: DiscoverAccountsParams): Promise<DiscoveryResult> {
    if (this.usesInstagramLogin()) {
      return this.discoverInstagramLoginAccounts(params);
    }

    const accessToken = params.credentials.accessToken;
    const url = `https://graph.facebook.com/${this.apiVersion}/me/accounts?fields=id,name,category,link,picture,access_token,instagram_business_account{id,username,name,profile_picture_url}&access_token=${accessToken}`;

    try {
      const res = await fetch(url);
      const data: any = await res.json();

      if (!res.ok || data.error) {
        throw new SocialOAuthFailedError(
          data.error?.message || 'Failed to discover Meta accounts',
          data
        );
      }

      const accounts: DiscoveredSocialAccount[] = [];
      const accountCredentialsMap: Record<string, RawCredentials> = {};

      const pages = data.data || [];

      for (const page of pages) {
        if (this.provider !== 'instagram') {
          const pageAccount: DiscoveredSocialAccount = {
            provider: 'facebook',
            providerAccountId: page.id,
            providerAccountType: 'facebook_page',
            username: page.id,
            displayName: page.name,
            profilePictureUrl: page.picture?.data?.url || null,
            profileUrl: page.link || `https://facebook.com/${page.id}`,
            metadata: {
              pageId: page.id,
              category: page.category,
            },
            capabilities: resolveAccountCapabilities(
              'facebook',
              'facebook_page',
              params.requestedScopes?.length ? params.requestedScopes : this.defaultOauthScopes()
            ),
            requiresDedicatedToken: true,
          };

          accounts.push(pageAccount);

          if (page.access_token) {
            accountCredentialsMap[page.id] = {
              accessToken: page.access_token,
              credentialType: 'page_access_token',
              scopes: params.requestedScopes?.length
                ? params.requestedScopes
                : this.defaultOauthScopes(),
            };
          }
        }

        // 2. Add Connected Instagram Business/Creator Account if present
        if (page.instagram_business_account && this.provider !== 'facebook') {
          const ig = page.instagram_business_account;
          const igAccount: DiscoveredSocialAccount = {
            provider: 'instagram',
            providerAccountId: ig.id,
            providerAccountType: 'instagram_business',
            username: ig.username || ig.id,
            displayName: ig.name || ig.username || 'Instagram Account',
            profilePictureUrl: ig.profile_picture_url || null,
            profileUrl: `https://instagram.com/${ig.username || ''}`,
            metadata: {
              instagramId: ig.id,
              linkedFacebookPageId: page.id,
            },
            capabilities: resolveAccountCapabilities(
              'instagram',
              'instagram_business',
              params.requestedScopes?.length ? params.requestedScopes : this.defaultOauthScopes()
            ),
            requiresDedicatedToken: true,
          };

          accounts.push(igAccount);

          if (page.access_token) {
            accountCredentialsMap[ig.id] = {
              accessToken: page.access_token,
              credentialType: 'page_access_token',
              scopes: params.requestedScopes?.length
                ? params.requestedScopes
                : this.defaultOauthScopes(),
            };
          }
        }
      }

      if (accounts.length === 0) {
        if (this.provider === 'facebook') {
          throw new SocialOAuthFailedError(
            'No Facebook Pages were found on this Facebook account. Please create or manage a Facebook Page at https://www.facebook.com/pages/create and try connecting again.'
          );
        }
        if (this.provider === 'instagram') {
          throw new SocialOAuthFailedError(
            'No Instagram Professional or Creator accounts were found connected to your Facebook Pages. Switch the Instagram account to Professional/Creator and link it to a Facebook Page, then try connecting again.'
          );
        }
        throw new SocialOAuthFailedError(
          'No Facebook Pages or linked Instagram Professional accounts were found. Create a Facebook Page and, if needed, link an Instagram Professional account, then try again.'
        );
      }

      // Remember which Facebook person connected these accounts. Meta's data-deletion and
      // deauthorize callbacks identify people by this app-scoped id, so without it we
      // couldn't find their data when they remove the app.
      const connectedByUserId = await this.fetchAppScopedUserId(accessToken);
      if (connectedByUserId) {
        for (const account of accounts) {
          account.metadata = { ...(account.metadata || {}), connectedByUserId };
        }
      }

      return {
        accounts,
        primaryCredentials: {
          ...params.credentials,
          scopes:
            params.requestedScopes?.length || params.credentials.scopes?.length
              ? params.requestedScopes || params.credentials.scopes
              : this.defaultOauthScopes(),
        },
        accountCredentialsMap,
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'Error querying Meta Graph API', error);
    }
  }

  private async discoverInstagramLoginAccounts(
    params: DiscoverAccountsParams
  ): Promise<DiscoveryResult> {
    const accessToken = params.credentials.accessToken;
    const url = `https://graph.instagram.com/${this.apiVersion}/me?fields=id,user_id,username,name,account_type,profile_picture_url&access_token=${encodeURIComponent(accessToken)}`;

    try {
      const res = await fetch(url);
      const data: any = await res.json();

      if (!res.ok || data.error || !data.id) {
        throw new SocialOAuthFailedError(
          data.error?.message ||
            'No Instagram Professional account was found. Switch the account to Professional or Creator in Instagram settings, then try Connect Instagram again.',
          data
        );
      }

      const igUserId = String(data.user_id || data.id);
      const accountType =
        String(data.account_type || '').toUpperCase() === 'MEDIA_CREATOR'
          ? 'instagram_creator'
          : 'instagram_business';
      const scopes = params.requestedScopes?.length
        ? params.requestedScopes
        : this.defaultOauthScopes();

      const account: DiscoveredSocialAccount = {
        provider: 'instagram',
        providerAccountId: igUserId,
        providerAccountType: accountType,
        username: data.username || igUserId,
        displayName: data.name || data.username || 'Instagram Account',
        profilePictureUrl: data.profile_picture_url || null,
        profileUrl: `https://instagram.com/${data.username || ''}`,
        metadata: {
          instagramId: igUserId,
          accountType: data.account_type || accountType,
        },
        capabilities: resolveAccountCapabilities('instagram', accountType, scopes),
        requiresDedicatedToken: true,
      };

      return {
        accounts: [account],
        primaryCredentials: {
          ...params.credentials,
          scopes: scopes.length || params.credentials.scopes?.length ? scopes : this.defaultOauthScopes(),
        },
        accountCredentialsMap: {
          [igUserId]: {
            accessToken,
            credentialType: 'access_token',
            scopes,
          },
        },
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'Error querying Instagram Graph API', error);
    }
  }

  async refreshCredentials(credentials: RawCredentials): Promise<RawCredentials> {
    if (this.usesInstagramLogin()) {
      try {
        const query = new URLSearchParams({
          grant_type: 'ig_refresh_token',
          access_token: credentials.accessToken,
        });
        const res = await fetch(`https://graph.instagram.com/refresh_access_token?${query.toString()}`);
        const data: any = await res.json();

        if (!res.ok || data.error || !data.access_token) {
          throw new SocialCredentialExpiredError(
            data.error?.message || 'Instagram token refresh failed',
            data
          );
        }

        const expiresIn = data.expires_in || 5184000;
        return {
          ...credentials,
          accessToken: data.access_token,
          expiresAt: new Date(Date.now() + expiresIn * 1000),
          refreshAfter: new Date(Date.now() + (expiresIn - 7 * 86400) * 1000),
        };
      } catch (error: any) {
        if (error instanceof SocialCredentialExpiredError) throw error;
        throw new SocialCredentialExpiredError(error.message || 'Failed to refresh Instagram token');
      }
    }

    const clientId = this.config?.clientId || '';
    const clientSecret = this.config?.clientSecret || '';

    const tokenUrl = `https://graph.facebook.com/${this.apiVersion}/oauth/access_token`;
    const query = new URLSearchParams({
      grant_type: 'fb_exchange_token',
      client_id: clientId,
      client_secret: clientSecret,
      fb_exchange_token: credentials.accessToken,
    });

    try {
      const res = await fetch(`${tokenUrl}?${query.toString()}`);
      const data: any = await res.json();

      if (!res.ok || data.error) {
        throw new SocialCredentialExpiredError(
          data.error?.message || 'Meta token refresh failed',
          data
        );
      }

      const expiresIn = data.expires_in || 5184000;
      const expiresAt = new Date(Date.now() + expiresIn * 1000);
      const refreshAfter = new Date(Date.now() + (expiresIn - 7 * 86400) * 1000);

      return {
        ...credentials,
        accessToken: data.access_token,
        expiresAt,
        refreshAfter,
      };
    } catch (error: any) {
      throw new SocialCredentialExpiredError(error.message || 'Failed to refresh Meta token');
    }
  }

  async validateCredentials(
    credentials: RawCredentials
  ): Promise<{ isValid: boolean; error?: string }> {
    try {
      const meHost = this.usesInstagramLogin() ? 'graph.instagram.com' : 'graph.facebook.com';
      const res = await fetch(
        `https://${meHost}/${this.apiVersion}/me?fields=id,name,username&access_token=${credentials.accessToken}`
      );
      const data: any = await res.json();

      if (res.ok && data.id) {
        return { isValid: true };
      }
      return { isValid: false, error: data.error?.message || 'Invalid access token' };
    } catch (error: any) {
      return { isValid: false, error: error.message || 'Validation request failed' };
    }
  }

  async verifyWebhook(params: WebhookVerificationParams): Promise<WebhookVerificationResult> {
    const mode = params.query['hub.mode'] as string;
    const token = params.query['hub.verify_token'] as string;
    const challenge = params.query['hub.challenge'] as string;

    if (mode === 'subscribe' && token) {
      if (token === this.config?.webhookVerifyToken) {
        return { isValid: true, challengeResponse: challenge };
      }
      return { isValid: false, error: 'Invalid verify_token' };
    }

    const signature = params.headers['x-hub-signature-256'] as string;
    const appSecret = this.config?.clientSecret || this.config?.webhookSecret || '';

    if (!signature || !appSecret) {
      return { isValid: false, error: 'Missing signature or webhook secret' };
    }

    const expectedSignature = `sha256=${crypto
      .createHmac('sha256', appSecret)
      .update(params.rawBody)
      .digest('hex')}`;

    try {
      const valid = crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
      );
      return { isValid: valid };
    } catch {
      return { isValid: false, error: 'Signature comparison failed' };
    }
  }

  async parseWebhookEvent(
    payload: any,
    _rawBody: string | Buffer
  ): Promise<NormalizedWebhookEvent[]> {
    const events: NormalizedWebhookEvent[] = [];
    const entries = payload?.entry || [];

    const objectType = String(payload?.object || '').toLowerCase();
    const eventProvider =
      objectType === 'instagram' || this.provider === 'instagram' ? 'instagram' : 'facebook';

    for (const entry of entries) {
      const entryId = entry.id;
      const timestamp = entry.time ? new Date(entry.time * 1000) : new Date();

      if (entry.changes) {
        for (const change of entry.changes) {
          events.push({
            provider: eventProvider,
            providerEventId: `${entryId}_${change.field}_${change.value?.comment_id || change.value?.id || timestamp.getTime()}`,
            providerAccountId: entryId,
            eventType: `${eventProvider}.${change.field}`,
            timestamp,
            payload: { ...(change.value || {}), field: change.field },
            rawEvent: change,
          });
        }
      }

      const messaging = entry.messaging || entry.standby || [];
      for (const msg of messaging) {
        events.push({
          provider: eventProvider,
          providerEventId: `msg_${msg.message?.mid || msg.timestamp || timestamp.getTime()}`,
          providerAccountId: entryId,
          eventType: `${eventProvider}.messaging`,
          timestamp: msg.timestamp ? new Date(Number(msg.timestamp)) : timestamp,
          payload: msg,
          rawEvent: msg,
        });
      }
    }

    return events;
  }

  private categorizeGraphError(data: any, status: number): ErrorCategory {
    const code = Number(data?.error?.code);
    if (status === 401 || code === 190 || code === 102) return 'credential';
    if (status === 429 || [4, 17, 32, 613, 80004].includes(code)) return 'rate_limited';
    if (status >= 400 && status < 500) return 'provider_rejected';
    return 'transient';
  }

  private async graphRequest(
    method: 'GET' | 'POST',
    path: string,
    accessToken: string,
    params: Record<string, string> = {}
  ): Promise<any> {
    const host = this.usesInstagramLogin() ? 'graph.instagram.com' : 'graph.facebook.com';
    const url = new URL(`https://${host}/${this.apiVersion}${path}`);
    const body = { ...params, access_token: accessToken };

    let response: Response;
    if (method === 'GET') {
      for (const [key, value] of Object.entries(body)) {
        url.searchParams.set(key, value);
      }
      response = await fetch(url.toString());
    } else {
      response = await fetch(url.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(body),
      });
    }

    const data: any = await response.json().catch(() => ({}));
    if (!response.ok || data.error) {
      const error: any = new Error(data.error?.message || 'Meta Graph API request failed');
      error.graph = data;
      error.status = response.status;
      throw error;
    }
    return data;
  }

  private async waitForInstagramContainer(containerId: string, accessToken: string): Promise<void> {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const status = await this.graphRequest('GET', `/${containerId}`, accessToken, {
        fields: 'status_code,status',
      });
      const code = String(status.status_code || '').toUpperCase();
      if (!code || code === 'FINISHED') return;
      if (code === 'ERROR' || code === 'EXPIRED') {
        throw new Error(status.status || 'Instagram media container failed');
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    throw new Error('Timed out waiting for Instagram media container');
  }

  async publish(input: PublishInput): Promise<PublishResult> {
    const isInstagram = input.account.providerAccountType.includes('instagram');
    const accountId = input.account.providerAccountId;
    const accessToken = input.credentials.accessToken;
    const executionPlan: PublishResult['executionPlan'] = [];
    const caption = [input.content.text, ...(input.content.hashtags || []).map((tag) =>
      tag.startsWith('#') ? tag : `#${tag}`
    )]
      .filter(Boolean)
      .join(' ');

    try {
      if (isInstagram) {
        const media = input.media?.[0];
        if (!media?.url) {
          return {
            success: false,
            providerPublicationId: null,
            providerPublicationUrl: null,
            executionPlan,
            error: {
              code: 'META_MEDIA_REQUIRED',
              message: 'Instagram publishing requires a publicly reachable image or video URL',
              category: 'validation',
            },
          };
        }

        executionPlan.push({ step: 'create_ig_container', status: 'processing' });
        const containerParams: Record<string, string> = { caption };
        const asStory = input.targetType === 'story';
        if (asStory) {
          containerParams.media_type = 'STORIES';
          if (media.mediaType === 'video') containerParams.video_url = media.url;
          else containerParams.image_url = media.url;
        } else if (media.mediaType === 'video') {
          containerParams.media_type = 'REELS';
          containerParams.video_url = media.url;
          // Cover frame chosen in Compose, in milliseconds from the start of the video.
          const coverMs = Number((input.providerOptions as { coverTimeMs?: unknown } | undefined)?.coverTimeMs);
          if (Number.isFinite(coverMs) && coverMs >= 0) containerParams.thumb_offset = String(Math.round(coverMs));
        } else {
          containerParams.image_url = media.url;
          const altText = (media as { altText?: string }).altText?.trim();
          if (altText) containerParams.alt_text = altText;
        }

        const productTags = (input.providerOptions as { productTags?: Array<{ product_id?: string; productId?: string }> } | undefined)
          ?.productTags;
        const tagged = (Array.isArray(productTags) ? productTags : [])
          .map((tag) => String(tag.product_id || tag.productId || '').trim())
          .filter(Boolean)
          .map((productId) => ({ product_id: productId, x: 0.5, y: 0.5 }));
        if (tagged.length) {
          containerParams.product_tags = JSON.stringify(tagged);
        }

        let container: { id?: string };
        try {
          container = await this.graphRequest('POST', `/${accountId}/media`, accessToken, containerParams);
        } catch (tagError: any) {
          if (!tagged.length) throw tagError;
          delete containerParams.product_tags;
          executionPlan.push({
            step: 'ig_product_tags',
            status: 'failed',
            error: tagError.message || 'Instagram rejected the shopping tags.',
          });
          container = await this.graphRequest('POST', `/${accountId}/media`, accessToken, containerParams);
        }
        const containerId = String(container.id || '');
        if (!containerId) throw new Error('Instagram did not return a media container id.');
        executionPlan[0].status = 'completed';
        executionPlan[0].providerStepId = containerId;

        if (media.mediaType === 'video') {
          executionPlan.push({ step: 'wait_ig_container', status: 'processing' });
          await this.waitForInstagramContainer(containerId, accessToken);
          executionPlan[1].status = 'completed';
          executionPlan[1].providerStepId = containerId;
        }

        executionPlan.push({ step: 'publish_ig_container', status: 'processing' });
        const published = await this.graphRequest('POST', `/${accountId}/media_publish`, accessToken, {
          creation_id: containerId,
        });
        executionPlan[executionPlan.length - 1].status = 'completed';
        executionPlan[executionPlan.length - 1].providerStepId = published.id;

        let permalink = `https://instagram.com/${input.account.username || ''}`;
        try {
          const details = await this.graphRequest('GET', `/${published.id}`, accessToken, {
            fields: 'permalink',
          });
          if (details.permalink) permalink = details.permalink;
        } catch {
          // Permalink lookup is best-effort
        }

        const firstComment = String((input.providerOptions as { firstComment?: string } | undefined)?.firstComment || '').trim();
        if (firstComment) {
          executionPlan.push({ step: 'ig_first_comment', status: 'processing' });
          try {
            await this.graphRequest('POST', `/${published.id}/comments`, accessToken, { message: firstComment });
            executionPlan[executionPlan.length - 1].status = 'completed';
          } catch (commentError: any) {
            executionPlan[executionPlan.length - 1].status = 'failed';
            executionPlan[executionPlan.length - 1].error = commentError.message;
          }
        }

        return {
          success: true,
          providerPublicationId: published.id,
          providerPublicationUrl: permalink,
          executionPlan,
        };
      }

      if (input.targetType === 'story') {
        const media = input.media?.[0];
        if (!media?.url) {
          return {
            success: false,
            providerPublicationId: null,
            providerPublicationUrl: null,
            executionPlan,
            error: {
              code: 'META_MEDIA_REQUIRED',
              message: 'A Facebook Story needs an image or video',
              category: 'validation',
            },
          };
        }
        executionPlan.push({ step: 'publish_fb_story', status: 'processing' });
        if (media.mediaType === 'video') {
          const story = await this.graphRequest('POST', `/${accountId}/video_stories`, accessToken, {
            file_url: media.url,
          });
          executionPlan[0].status = 'completed';
          executionPlan[0].providerStepId = story.post_id || story.id;
          return {
            success: true,
            providerPublicationId: story.post_id || story.id,
            providerPublicationUrl: `https://facebook.com/${story.post_id || story.id}`,
            executionPlan,
          };
        }
        const photo = await this.graphRequest('POST', `/${accountId}/photos`, accessToken, {
          url: media.url,
          published: 'false',
        });
        const story = await this.graphRequest('POST', `/${accountId}/photo_stories`, accessToken, {
          photo_id: photo.id,
        });
        executionPlan[0].status = 'completed';
        executionPlan[0].providerStepId = story.post_id || story.id;
        return {
          success: true,
          providerPublicationId: story.post_id || story.id,
          providerPublicationUrl: `https://facebook.com/${story.post_id || story.id}`,
          executionPlan,
        };
      }

      if (input.media?.[0]?.url && input.media[0].mediaType !== 'video') {
        executionPlan.push({ step: 'upload_fb_media', status: 'processing' });
        const photoParams: Record<string, string> = {
          url: input.media[0].url,
          caption,
          published: 'true',
        };
        const altText = (input.media[0] as { altText?: string }).altText?.trim();
        if (altText) photoParams.alt_text_custom = altText;
        const photo = await this.graphRequest('POST', `/${accountId}/photos`, accessToken, photoParams);
        executionPlan[0].status = 'completed';
        executionPlan[0].providerStepId = photo.post_id || photo.id;
        const postId = photo.post_id || photo.id;
        return {
          success: true,
          providerPublicationId: postId,
          providerPublicationUrl: `https://facebook.com/${postId}`,
          executionPlan,
        };
      }

      executionPlan.push({ step: 'publish_fb_feed', status: 'processing' });
      const feedParams: Record<string, string> = { message: caption || input.content.text };
      if (input.content.linkUrl) feedParams.link = input.content.linkUrl;
      const feed = await this.graphRequest('POST', `/${accountId}/feed`, accessToken, feedParams);
      executionPlan[0].status = 'completed';
      executionPlan[0].providerStepId = feed.id;

      return {
        success: true,
        providerPublicationId: feed.id,
        providerPublicationUrl: `https://facebook.com/${feed.id}`,
        executionPlan,
      };
    } catch (error: any) {
      const last = executionPlan[executionPlan.length - 1];
      if (last && last.status === 'processing') {
        last.status = 'failed';
        last.error = error.message;
      }
      return {
        success: false,
        providerPublicationId: null,
        providerPublicationUrl: null,
        executionPlan,
        error: {
          code: 'META_PUBLISH_FAILED',
          message: error.message || 'Meta publish request failed',
          category: this.categorizeGraphError(error.graph, error.status || 500),
          rawError: error.graph || error,
        },
      };
    }
  }

  async sendReply(input: SendReplyInput): Promise<SendReplyResult> {
    const conversationId = input.providerConversationId || '';
    if (conversationId.startsWith('comment:')) {
      const commentId = conversationId.slice('comment:'.length);
      const result = await this.graphRequest(
        'POST',
        `/${commentId}/comments`,
        input.credentials.accessToken,
        { message: input.text }
      );
      return { providerMessageId: result.id || result.message_id };
    }

    const pageId = input.account.providerAccountId;
    const recipientId = input.customerId || conversationId;
    const result = await this.graphRequest(
      'POST',
      `/${pageId}/messages`,
      input.credentials.accessToken,
      {
        recipient: JSON.stringify({ id: recipientId }),
        message: JSON.stringify(metaMessage(input.text, input.quickReplies)),
      }
    );
    return { providerMessageId: result.message_id || result.id };
  }

  async fetchPostInsights(input: FetchPostInsightsInput): Promise<PostInsights> {
    const accessToken = input.credentials.accessToken;
    const postId = input.providerPublicationId;
    const isInstagram = input.account.providerAccountType.includes('instagram');
    const raw: Record<string, number> = {};

    if (isInstagram) {
      try {
        const media = await this.graphRequest('GET', `/${postId}`, accessToken, {
          fields: 'like_count,comments_count,media_type',
        });
        raw.likes = Number(media.like_count || 0);
        raw.comments = Number(media.comments_count || 0);
      } catch {
        // Media fields can lag immediately after publish
      }

      try {
        const insights = await this.graphRequest('GET', `/${postId}/insights`, accessToken, {
          metric: 'impressions,reach,saved,likes,comments,shares,plays,total_interactions,views',
        });
        for (const item of insights.data || []) {
          const value = Number(item.values?.[0]?.value || 0);
          raw[String(item.name)] = value;
        }
      } catch {
        // Insight metrics vary by media type and age
      }
    } else {
      try {
        const post = await this.graphRequest('GET', `/${postId}`, accessToken, {
          fields: 'shares,likes.summary(true),comments.summary(true)',
        });
        raw.likes = Number(post.likes?.summary?.total_count || 0);
        raw.comments = Number(post.comments?.summary?.total_count || 0);
        raw.shares = Number(post.shares?.count || 0);
      } catch {
        // Post engagement fields are best-effort
      }

      try {
        const insights = await this.graphRequest('GET', `/${postId}/insights`, accessToken, {
          metric: 'post_impressions,post_impressions_unique,post_engaged_users,post_clicks',
        });
        for (const item of insights.data || []) {
          const value = Number(item.values?.[0]?.value || 0);
          raw[String(item.name)] = value;
        }
      } catch {
        // Insights may be empty for new posts
      }
    }

    const impressions = raw.impressions || raw.post_impressions || raw.views || raw.plays || 0;
    const reach = raw.reach || raw.post_impressions_unique || 0;
    const likes = raw.likes || 0;
    const comments = raw.comments || 0;
    const shares = raw.shares || 0;
    const clicks = raw.post_clicks || raw.clicks || 0;
    const saves = raw.saved || 0;
    const videoViews = raw.plays || raw.views || raw.video_views || 0;
    const engagements =
      raw.total_interactions ||
      raw.post_engaged_users ||
      raw.engagement ||
      likes + comments + shares + saves;

    const demographics = await this.readAudienceDemographics(
      input.account.providerAccountId,
      accessToken,
      isInstagram
    );

    return {
      provider: isInstagram ? 'instagram' : 'facebook',
      providerPublicationId: postId,
      fetchedAt: new Date().toISOString(),
      impressions,
      reach,
      engagements,
      likes,
      comments,
      shares,
      clicks,
      videoViews,
      saves,
      age: demographics.age,
      gender: demographics.gender,
      location: demographics.location,
      raw,
    };
  }

  private async readAudienceDemographics(
    accountId: string,
    accessToken: string,
    isInstagram: boolean
  ): Promise<{
    age?: Array<{ label: string; value: number }>;
    gender?: Array<{ name: string; value: number }>;
    location?: Array<{ label: string; value: number }>;
  }> {
    if (!accountId) return {};
    try {
      if (isInstagram) {
        const insights = await this.graphRequest('GET', `/${accountId}/insights`, accessToken, {
          metric: 'follower_demographics',
          period: 'lifetime',
          metric_type: 'total_value',
          breakdown: 'age,gender,country',
        });
        return parseMetaDemographics(insights);
      }
      const insights = await this.graphRequest('GET', `/${accountId}/insights`, accessToken, {
        metric: 'page_fans_gender_age,page_fans_country',
        period: 'lifetime',
      });
      return parseMetaDemographics(insights);
    } catch {
      return {};
    }
  }

  async listRecentComments(input: ListRecentCommentsInput): Promise<ProviderInboxComment[]> {
    const isInstagram =
      this.provider === 'instagram' || input.account.providerAccountType.includes('instagram');
    const client = new MetaStudioClient(input.credentials.accessToken);
    const listed = isInstagram
      ? await client.listInstagramMedia(input.account.providerAccountId)
      : await client.listFacebookContent(input.account.providerAccountId);
    const comments: ProviderInboxComment[] = [];
    for (const post of listed.items.slice(0, 10)) {
      try {
        const rows = await client.listComments(post.id, isInstagram);
        for (const row of rows) {
          if (!row.id || !row.text) continue;
          comments.push({
            provider: isInstagram ? 'instagram' : this.provider === 'meta' ? 'facebook' : this.provider,
            providerAccountId: input.account.providerAccountId,
            providerConversationId: `comment:${row.id}`,
            providerMessageId: row.id,
            customer: { id: row.author || 'unknown', name: row.author || 'Someone', handle: row.author || 'meta' },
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

  private defaultOauthScopes(): string[] {
    const facebook = [
      'pages_show_list',
      'pages_read_engagement',
      'pages_manage_posts',
      'pages_manage_metadata',
      'pages_messaging',
      'pages_read_user_content',
      'pages_manage_engagement',
    ];
    const instagramLogin = [
      'instagram_business_basic',
      'instagram_business_content_publish',
      'instagram_business_manage_messages',
      'instagram_business_manage_comments',
      'instagram_business_manage_insights',
    ];
    const instagramViaFacebook = [
      'instagram_basic',
      'instagram_content_publish',
      'instagram_manage_comments',
      'instagram_manage_insights',
      'instagram_manage_messages',
      'pages_show_list',
      'pages_read_engagement',
    ];
    if (this.provider === 'facebook') return facebook;
    if (this.provider === 'instagram') {
      return this.usesInstagramLogin() ? instagramLogin : instagramViaFacebook;
    }
    return Array.from(new Set([...facebook, ...instagramViaFacebook]));
  }

  async subscribeAppWebhooks(input: {
    credentials: RawCredentials;
    account: {
      providerAccountId: string;
      providerAccountType: string;
      linkedFacebookPageId?: string;
    };
  }): Promise<{ subscribed: boolean; error?: string }> {
    const accessToken = input.credentials.accessToken;
    const isInstagram = input.account.providerAccountType.includes('instagram');
    const targetId =
      !this.usesInstagramLogin() && isInstagram && input.account.linkedFacebookPageId
        ? input.account.linkedFacebookPageId
        : input.account.providerAccountId;

    try {
      const params: Record<string, string> = {};
      if (!this.usesInstagramLogin()) {
        params.subscribed_fields = isInstagram
          ? 'feed,mention,messages,messaging_postbacks,message_deliveries'
          : 'feed,mention,messages,messaging_postbacks,message_deliveries,message_reads';
      }
      await this.graphRequest('POST', `/${targetId}/subscribed_apps`, accessToken, params);
      return { subscribed: true };
    } catch (error: any) {
      return { subscribed: false, error: error.message || 'Failed to subscribe Meta webhooks' };
    }
  }
}

function parseMetaDemographics(payload: any): {
  age?: Array<{ label: string; value: number }>;
  gender?: Array<{ name: string; value: number }>;
  location?: Array<{ label: string; value: number }>;
} {
  const age = new Map<string, number>();
  const gender = new Map<string, number>();
  const location = new Map<string, number>();

  const add = (map: Map<string, number>, key: string, value: number) => {
    const label = key.trim();
    if (!label || !Number.isFinite(value) || value <= 0) return;
    map.set(label, (map.get(label) || 0) + value);
  };

  const walkValue = (value: unknown, dimension?: string) => {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      for (const item of value) walkValue(item, dimension);
      return;
    }
    const record = value as Record<string, unknown>;
    if (record.dimension_values && record.value != null) {
      const dims = Array.isArray(record.dimension_values)
        ? record.dimension_values.map((item) => String(item))
        : [];
      const amount = Number(record.value);
      dims.forEach((dim) => {
        if (/^\d/.test(dim) || dim.includes('-')) add(age, dim, amount);
        else if (/^(m|f|male|female|u|unknown)/i.test(dim)) add(gender, dim, amount);
        else add(location, dim, amount);
      });
      return;
    }
    for (const [key, raw] of Object.entries(record)) {
      if (key === 'value' || key === 'end_time') continue;
      const amount = Number(raw);
      if (Number.isFinite(amount)) {
        if (dimension === 'country' || key.length === 2) add(location, key, amount);
        else if (key.includes('.') || key.includes('_')) {
          const [left, right] = key.split(/[._]/);
          if (left) add(gender, left, amount);
          if (right) add(age, right, amount);
        } else if (dimension === 'age' || /^\d/.test(key)) add(age, key, amount);
        else if (dimension === 'gender') add(gender, key, amount);
        else add(location, key, amount);
      } else {
        walkValue(raw, key);
      }
    }
  };

  for (const item of payload?.data || []) {
    const name = String(item.name || '');
    const dimension = name.includes('country') ? 'country' : name.includes('gender') ? 'gender' : name.includes('age') ? 'age' : undefined;
    walkValue(item.values?.[0]?.value ?? item.total_value ?? item, dimension);
    walkValue(item.total_value?.breakdowns, dimension);
  }

  const ageRows = [...age.entries()].map(([label, value]) => ({ label, value }));
  const genderRows = [...gender.entries()].map(([name, value]) => ({ name, value }));
  const locationRows = [...location.entries()].map(([label, value]) => ({ label, value }));
  return {
    age: ageRows.length ? ageRows : undefined,
    gender: genderRows.length ? genderRows : undefined,
    location: locationRows.length ? locationRows : undefined,
  };
}

/**
 * A Send API message, with quick replies when given (Messenger and Instagram: up to 13, titles
 * up to 20 characters). Tapping one sends its title back as the customer's message.
 */
export function metaMessage(text: string, quickReplies?: string[]) {
  const replies = (quickReplies || []).map((t) => t.trim()).filter(Boolean).slice(0, 13);
  if (!replies.length) return { text };
  return {
    text,
    quick_replies: replies.map((title, i) => ({ content_type: 'text', title: title.slice(0, 20), payload: `VOXERA_QR_${i + 1}` })),
  };
}
