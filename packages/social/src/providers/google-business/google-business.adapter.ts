import { BaseSocialProviderAdapter } from '../../core/provider.adapter';
import type { ProviderBaseConfig, ProviderInfo } from '../../core/provider.types';
import type { OAuthAuthorizationParams, OAuthCallbackParams, OAuthTokens } from '../../core/oauth.types';
import type { DiscoverAccountsParams, DiscoveryResult } from '../../core/discovery.types';
import type { RawCredentials } from '../../core/credential.types';
import { resolveAccountCapabilities } from '../../core/provider.capabilities';
import { SocialOAuthFailedError } from '../../core/errors';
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
import { GoogleBusinessClient } from './google-business-client';

const SCOPE = 'https://www.googleapis.com/auth/business.manage';

export class GoogleBusinessProviderAdapter extends BaseSocialProviderAdapter<ProviderBaseConfig> {
  constructor(config?: ProviderBaseConfig) {
    super('google_business', 'Google Business Profile', config);
  }

  getInfo(): ProviderInfo {
    return {
      provider: 'google_business',
      displayName: 'Google Business Profile',
      description: 'Connect a location to publish local posts, reply to reviews, and read performance counts.',
      authMethod: 'oauth2',
      supportedAccountTypes: ['google_business_location'],
      features: { publishing: true, analytics: true, webhooks: false, tokenRefresh: true, accountDiscovery: true },
      documentationUrl: 'https://developers.google.com/my-business',
    };
  }

  async getAuthorizationUrl(params: OAuthAuthorizationParams): Promise<string> {
    const query = new URLSearchParams({
      client_id: this.config?.clientId || '',
      redirect_uri: params.redirectUri || this.config?.redirectUri || '',
      response_type: 'code',
      scope: SCOPE,
      access_type: 'offline',
      prompt: 'consent',
      state: params.state,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${query.toString()}`;
  }

  async exchangeAuthorizationCode(params: OAuthCallbackParams): Promise<OAuthTokens> {
    return googleToken({
      code: params.code,
      client_id: this.config?.clientId || '',
      client_secret: this.config?.clientSecret || '',
      redirect_uri: params.redirectUri || this.config?.redirectUri || '',
      grant_type: 'authorization_code',
    });
  }

  async discoverAccounts(params: DiscoverAccountsParams): Promise<DiscoveryResult> {
    const client = new GoogleBusinessClient(params.credentials.accessToken);
    const accounts = await client.accounts();
    const discovered = [];
    for (const account of accounts.accounts || []) {
      const locations = await client.locations(account.name);
      for (const location of locations.locations || []) {
        const parent = `${account.name}/${location.name}`;
        discovered.push({
          provider: 'google_business' as const,
          providerAccountId: parent,
          providerAccountType: 'google_business_location' as const,
          username: location.title || location.name,
          displayName: location.title || 'Location',
          profilePictureUrl: null,
          profileUrl: location.metadata?.mapsUri || location.websiteUri || null,
          metadata: {
            accountName: account.name,
            locationName: location.name,
            parent,
          },
          capabilities: resolveAccountCapabilities('google_business', 'google_business_location', params.credentials.scopes || [SCOPE]),
        });
      }
    }
    if (!discovered.length) {
      throw new SocialOAuthFailedError('No Google Business locations were returned for this login');
    }
    return { accounts: discovered, primaryCredentials: params.credentials };
  }

  async refreshCredentials(credentials: RawCredentials): Promise<RawCredentials> {
    if (!credentials.refreshToken) throw new SocialOAuthFailedError('Google refresh token is missing');
    const tokens = await googleToken({
      client_id: this.config?.clientId || '',
      client_secret: this.config?.clientSecret || '',
      refresh_token: credentials.refreshToken,
      grant_type: 'refresh_token',
    });
    return {
      ...credentials,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken || credentials.refreshToken,
      expiresAt: tokens.expiresIn ? new Date(Date.now() + tokens.expiresIn * 1000) : credentials.expiresAt,
    };
  }

  async validateCredentials(credentials: RawCredentials) {
    try {
      await new GoogleBusinessClient(credentials.accessToken).accounts();
      return { isValid: true };
    } catch (error: any) {
      return { isValid: false, error: error.message };
    }
  }

  async publish(input: PublishInput): Promise<PublishResult> {
    const topic = String(input.providerOptions.topicType || 'STANDARD').toUpperCase();
    const summary = input.content.text || '';
    if (!summary) return publishFailure('GBP_TEXT', 'A local post needs text.', 'validation');
    const body: Record<string, unknown> = { languageCode: 'en', summary, topicType: topic };
    if (input.content.linkUrl) {
      body.callToAction = { actionType: String(input.providerOptions.actionType || 'LEARN_MORE'), url: input.content.linkUrl };
    }
    const photo = input.media.find((item) => item.mediaType === 'image');
    if (photo) body.media = [{ mediaFormat: 'PHOTO', sourceUrl: photo.url }];
    if (topic === 'EVENT') {
      const start = String(input.providerOptions.eventStart || '');
      if (!start) return publishFailure('GBP_EVENT', 'An event post needs a start date.', 'validation');
      const [year, month, day] = start.split('-').map(Number);
      body.event = {
        title: String(input.providerOptions.eventTitle || summary.slice(0, 58)),
        schedule: { startDate: { year, month, day }, endDate: { year, month, day } },
      };
    }
    if (topic === 'OFFER') {
      body.offer = { title: String(input.providerOptions.offerTitle || summary.slice(0, 58)) };
    }
    try {
      const created = await new GoogleBusinessClient(input.credentials.accessToken).createPost(input.account.providerAccountId, body);
      return {
        success: true,
        providerPublicationId: created.name || null,
        providerPublicationUrl: created.searchUrl || null,
      };
    } catch (error: any) {
      return publishFailure('GBP_PUBLISH', error.message || 'Google Business post failed', categorizeHttpStatus(error.status || 500), error.details);
    }
  }

  async sendReply(input: SendReplyInput): Promise<SendReplyResult> {
    await new GoogleBusinessClient(input.credentials.accessToken).replyToReview(input.providerConversationId, input.text);
    return { providerMessageId: input.providerConversationId };
  }

  async listRecentComments(input: ListRecentCommentsInput): Promise<ProviderInboxComment[]> {
    const data = await new GoogleBusinessClient(input.credentials.accessToken).reviews(input.account.providerAccountId);
    return (data.reviews || []).filter((review: any) => review.comment).map((review: any) => ({
      provider: 'google_business',
      providerAccountId: input.account.providerAccountId,
      providerConversationId: review.name,
      providerMessageId: review.reviewId || review.name,
      customer: {
        id: review.reviewId || review.name,
        name: review.reviewer?.displayName || 'Google reviewer',
        handle: review.reviewer?.displayName || '',
      },
      text: review.comment,
      sentAt: new Date(review.updateTime || review.createTime || Date.now()),
    }));
  }

  async fetchPostInsights(input: FetchPostInsightsInput): Promise<PostInsights> {
    const locationName = String(input.account.providerAccountId.split('/locations/')[1] ? `locations/${input.account.providerAccountId.split('/locations/')[1]}` : '');
    const data = await new GoogleBusinessClient(input.credentials.accessToken).performance(locationName);
    const raw: Record<string, number> = {};
    for (const series of data.multiDailyMetricTimeSeries || []) {
      const metric = series.dailyMetricTimeSeries?.dailyMetric || series.dailyMetric;
      const values = series.dailyMetricTimeSeries?.timeSeries?.datedValues || series.timeSeries?.datedValues || [];
      const total = values.reduce((sum: number, row: any) => sum + Number(row.value || 0), 0);
      if (metric) raw[metric] = total;
    }
    const impressions = ['BUSINESS_IMPRESSIONS_DESKTOP_MAPS', 'BUSINESS_IMPRESSIONS_DESKTOP_SEARCH', 'BUSINESS_IMPRESSIONS_MOBILE_MAPS', 'BUSINESS_IMPRESSIONS_MOBILE_SEARCH']
      .reduce((sum, key) => sum + (raw[key] || 0), 0);
    return {
      provider: 'google_business',
      providerPublicationId: input.providerPublicationId,
      fetchedAt: new Date().toISOString(),
      impressions: impressions || undefined,
      clicks: raw.WEBSITE_CLICKS,
      raw,
    };
  }
}

async function googleToken(fields: Record<string, string>): Promise<OAuthTokens> {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields),
  });
  const data = await readJson(response);
  if (!response.ok) throw new SocialOAuthFailedError(data.error_description || data.error || 'Google token request failed');
  return { accessToken: data.access_token, refreshToken: data.refresh_token, expiresIn: data.expires_in, scope: data.scope };
}
