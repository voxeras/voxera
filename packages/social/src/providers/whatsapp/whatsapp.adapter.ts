import { BaseSocialProviderAdapter } from '../../core/provider.adapter';
import type { ProviderBaseConfig, ProviderInfo } from '../../core/provider.types';
import type { OAuthAuthorizationParams, OAuthCallbackParams, OAuthTokens } from '../../core/oauth.types';
import type { DiscoverAccountsParams, DiscoveryResult } from '../../core/discovery.types';
import type { RawCredentials } from '../../core/credential.types';
import { resolveAccountCapabilities } from '../../core/provider.capabilities';
import { SocialOAuthFailedError } from '../../core/errors';
import { publishFailure, providerRequest, readJson } from '../../core/provider-http';
import type { PublishResult } from '../../core/publishing.types';
import type { SendReplyInput, SendReplyResult } from '../../core/publishing.types';
import { WhatsAppClient } from './whatsapp-client';

const GRAPH = 'https://graph.facebook.com/v21.0';
const SCOPES = ['whatsapp_business_management', 'whatsapp_business_messaging', 'business_management'];

export class WhatsAppProviderAdapter extends BaseSocialProviderAdapter<ProviderBaseConfig> {
  constructor(config?: ProviderBaseConfig) {
    super('whatsapp', 'WhatsApp Business', config);
  }

  getInfo(): ProviderInfo {
    return {
      provider: 'whatsapp',
      displayName: 'WhatsApp Business',
      description: 'Connect a WhatsApp Business number to read messages, reply in the open window, and send approved templates.',
      authMethod: 'oauth2',
      supportedAccountTypes: ['whatsapp_number'],
      features: { publishing: false, analytics: false, webhooks: true, tokenRefresh: true, accountDiscovery: true },
      documentationUrl: 'https://developers.facebook.com/docs/whatsapp/cloud-api',
    };
  }

  async getAuthorizationUrl(params: OAuthAuthorizationParams): Promise<string> {
    const query = new URLSearchParams({
      client_id: this.config?.clientId || '',
      redirect_uri: params.redirectUri || this.config?.redirectUri || '',
      state: params.state,
      response_type: 'code',
      scope: (params.scopes?.length ? params.scopes : SCOPES).join(','),
    });
    return `https://www.facebook.com/v21.0/dialog/oauth?${query.toString()}`;
  }

  async exchangeAuthorizationCode(params: OAuthCallbackParams): Promise<OAuthTokens> {
    const short = await graphToken({
      client_id: this.config?.clientId || '',
      client_secret: this.config?.clientSecret || '',
      redirect_uri: params.redirectUri || this.config?.redirectUri || '',
      code: params.code,
    });
    const long = await graphToken({
      grant_type: 'fb_exchange_token',
      client_id: this.config?.clientId || '',
      client_secret: this.config?.clientSecret || '',
      fb_exchange_token: short.accessToken,
    }).catch(() => short);
    return long.accessToken ? long : short;
  }

  async discoverAccounts(params: DiscoverAccountsParams): Promise<DiscoveryResult> {
    const token = params.credentials.accessToken;
    const businesses = await providerRequest(`${GRAPH}/me/businesses`, token);
    const accounts = [];
    for (const business of businesses.data || []) {
      const wabas = await providerRequest(`${GRAPH}/${business.id}/owned_whatsapp_business_accounts`, token);
      for (const waba of wabas.data || []) {
        const phones = await providerRequest(`${GRAPH}/${waba.id}/phone_numbers`, token);
        for (const phone of phones.data || []) {
          accounts.push({
            provider: 'whatsapp' as const,
            providerAccountId: phone.id,
            providerAccountType: 'whatsapp_number' as const,
            username: phone.display_phone_number || phone.id,
            displayName: phone.verified_name || phone.display_phone_number || 'WhatsApp',
            profilePictureUrl: null,
            profileUrl: null,
            metadata: { phoneNumberId: phone.id, wabaId: waba.id, businessId: business.id },
            capabilities: resolveAccountCapabilities('whatsapp', 'whatsapp_number', params.credentials.scopes || SCOPES),
          });
        }
      }
    }
    if (!accounts.length) throw new SocialOAuthFailedError('No WhatsApp Business phone numbers were returned for this login');
    return { accounts, primaryCredentials: params.credentials };
  }

  async refreshCredentials(credentials: RawCredentials): Promise<RawCredentials> {
    const long = await graphToken({
      grant_type: 'fb_exchange_token',
      client_id: this.config?.clientId || '',
      client_secret: this.config?.clientSecret || '',
      fb_exchange_token: credentials.accessToken,
    });
    return {
      ...credentials,
      accessToken: long.accessToken || credentials.accessToken,
      expiresAt: long.expiresIn ? new Date(Date.now() + long.expiresIn * 1000) : credentials.expiresAt,
    };
  }

  async validateCredentials(credentials: RawCredentials) {
    try {
      await providerRequest(`${GRAPH}/me`, credentials.accessToken);
      return { isValid: true };
    } catch (error: any) {
      return { isValid: false, error: error.message };
    }
  }

  async publish(): Promise<PublishResult> {
    return publishFailure('WHATSAPP_NO_FEED', 'WhatsApp does not publish a public post. Reply in the inbox or send an approved template.', 'validation');
  }

  async sendReply(input: SendReplyInput): Promise<SendReplyResult> {
    const sent = await new WhatsAppClient(input.credentials.accessToken, input.account.providerAccountId).sendText(
      input.customerId || '',
      input.text
    );
    return { providerMessageId: sent.messages?.[0]?.id || '' };
  }
}

async function graphToken(fields: Record<string, string>): Promise<OAuthTokens> {
  const query = new URLSearchParams(fields);
  const response = await fetch(`${GRAPH}/oauth/access_token?${query.toString()}`);
  const data = await readJson(response);
  if (!response.ok) throw new SocialOAuthFailedError(data.error?.message || 'WhatsApp token exchange failed');
  return { accessToken: data.access_token, expiresIn: data.expires_in };
}
