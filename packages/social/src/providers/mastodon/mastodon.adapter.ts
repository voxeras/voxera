import { createHash, randomBytes } from 'crypto';
import { BaseSocialProviderAdapter } from '../../core/provider.adapter';
import type { ProviderBaseConfig, ProviderInfo } from '../../core/provider.types';
import type { OAuthAuthorizationParams, OAuthCallbackParams, OAuthTokens } from '../../core/oauth.types';
import type { DiscoverAccountsParams, DiscoveryResult } from '../../core/discovery.types';
import type { RawCredentials } from '../../core/credential.types';
import { resolveAccountCapabilities } from '../../core/provider.capabilities';
import { SocialOAuthFailedError } from '../../core/errors';
import { categorizeHttpStatus, publishFailure, readJson } from '../../core/provider-http';
import { ProviderRequestError } from '../../core/provider-http';
import type {
  ListRecentCommentsInput,
  ProviderInboxComment,
  PublishInput,
  PublishResult,
  SendReplyInput,
  SendReplyResult,
} from '../../core/publishing.types';
import { MastodonClient, mastodonOrigin } from './mastodon-client';

export class MastodonProviderAdapter extends BaseSocialProviderAdapter<ProviderBaseConfig> {
  constructor(config?: ProviderBaseConfig) {
    super('mastodon', 'Mastodon', config);
  }

  isConfigured() {
    return true;
  }

  getInfo(): ProviderInfo {
    return {
      provider: 'mastodon',
      displayName: 'Mastodon',
      description: 'Connect any Mastodon server to post, reply, boost, favourite, and bookmark.',
      authMethod: 'oauth2',
      supportedAccountTypes: ['mastodon_user'],
      features: { publishing: true, analytics: true, webhooks: false, tokenRefresh: true, accountDiscovery: true },
      documentationUrl: 'https://docs.joinmastodon.org/api/',
    };
  }

  async prepareOAuth(input: { context?: Record<string, string> }) {
    const origin = mastodonOrigin(input.context?.instance || '');
    const redirectUri = this.config?.redirectUri || '';
    const response = await fetch(`${origin}/api/v1/apps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Voxera',
        redirect_uris: redirectUri,
        scopes: 'read write follow',
        website: origin,
      }),
    });
    const data = await readJson(response);
    if (!response.ok || !data.client_id) {
      throw new SocialOAuthFailedError(data.error || 'This Mastodon server did not register the app');
    }
    return {
      codeVerifier: randomBytes(32).toString('base64url'),
      oauthContext: {
        instance: origin,
        clientId: data.client_id,
        clientSecret: data.client_secret || '',
      },
    };
  }

  async getAuthorizationUrl(params: OAuthAuthorizationParams): Promise<string> {
    const origin = params.oauthContext?.instance || '';
    const verifier = '';
    const challenge = params.codeChallenge || createHash('sha256').update(verifier).digest('base64url');
    const query = new URLSearchParams({
      client_id: params.oauthContext?.clientId || '',
      redirect_uri: params.redirectUri || this.config?.redirectUri || '',
      response_type: 'code',
      scope: 'read write follow',
      state: params.state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });
    return `${origin}/oauth/authorize?${query.toString()}`;
  }

  async exchangeAuthorizationCode(params: OAuthCallbackParams): Promise<OAuthTokens> {
    const origin = params.oauthContext?.instance || '';
    const response = await fetch(`${origin}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code: params.code,
        client_id: params.oauthContext?.clientId,
        client_secret: params.oauthContext?.clientSecret,
        redirect_uri: params.redirectUri || this.config?.redirectUri || '',
        code_verifier: params.codeVerifier,
      }),
    });
    const data = await readJson(response);
    if (!response.ok) throw new SocialOAuthFailedError(data.error_description || data.error || 'Mastodon token exchange failed');
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
      scope: data.scope,
      rawResponse: { instance: origin, clientId: params.oauthContext?.clientId, clientSecret: params.oauthContext?.clientSecret },
    };
  }

  async discoverAccounts(params: DiscoverAccountsParams): Promise<DiscoveryResult> {
    const instance = String(params.credentials.tokenMetadata?.instance || '');
    const client = new MastodonClient(instance, params.credentials.accessToken);
    const me = await client.me();
    return {
      accounts: [{
        provider: 'mastodon',
        providerAccountId: String(me.id),
        providerAccountType: 'mastodon_user',
        username: me.acct || me.username,
        displayName: me.display_name || me.username,
        profilePictureUrl: me.avatar || null,
        profileUrl: me.url || null,
        metadata: { instance },
        capabilities: resolveAccountCapabilities('mastodon', 'mastodon_user', params.credentials.scopes || ['read', 'write', 'follow']),
      }],
      primaryCredentials: {
        ...params.credentials,
        tokenMetadata: { ...(params.credentials.tokenMetadata || {}), instance },
      },
    };
  }

  async refreshCredentials(credentials: RawCredentials): Promise<RawCredentials> {
    const instance = String(credentials.tokenMetadata?.instance || '');
    if (!credentials.refreshToken || !instance) throw new SocialOAuthFailedError('Mastodon refresh token is missing');
    const response = await fetch(`${instance}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'refresh_token',
        refresh_token: credentials.refreshToken,
        client_id: credentials.tokenMetadata?.clientId,
        client_secret: credentials.tokenMetadata?.clientSecret,
      }),
    });
    const data = await readJson(response);
    if (!response.ok) throw new SocialOAuthFailedError(data.error || 'Mastodon token refresh failed');
    return {
      ...credentials,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || credentials.refreshToken,
      expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : credentials.expiresAt,
    };
  }

  async validateCredentials(credentials: RawCredentials) {
    try {
      await new MastodonClient(String(credentials.tokenMetadata?.instance || ''), credentials.accessToken).me();
      return { isValid: true };
    } catch (error: any) {
      return { isValid: false, error: error.message };
    }
  }

  async publish(input: PublishInput): Promise<PublishResult> {
    try {
      const client = new MastodonClient(String(input.credentials.tokenMetadata?.instance || input.account.providerAccountId), input.credentials.accessToken);
      const mediaIds = [];
      for (const media of input.media.filter((item) => item.mediaType === 'image' || item.mediaType === 'video')) {
        const uploaded = await client.uploadMedia(media.url, media.mimeType);
        mediaIds.push(uploaded.id);
      }
      const pollOptions = Array.isArray(input.providerOptions.pollOptions) ? input.providerOptions.pollOptions.map(String).filter(Boolean) : [];
      const status = await client.createStatus({
        status: input.content.text,
        visibility: String(input.providerOptions.visibility || 'public'),
        spoiler_text: String(input.providerOptions.spoiler || ''),
        in_reply_to_id: input.providerOptions.replyToId ? String(input.providerOptions.replyToId) : undefined,
        media_ids: mediaIds,
        poll: pollOptions.length > 1 ? { options: pollOptions, expires_in: Number(input.providerOptions.pollExpiresIn || 86400) } : undefined,
      });
      return { success: true, providerPublicationId: status.id, providerPublicationUrl: status.url || null };
    } catch (error: any) {
      const message = error instanceof ProviderRequestError ? error.message : error.message;
      return publishFailure('MASTODON_PUBLISH', message || 'Mastodon publish failed', categorizeHttpStatus(error.status || 500), error.details);
    }
  }

  async sendReply(input: SendReplyInput): Promise<SendReplyResult> {
    const result = await this.publish({
      account: input.account,
      credentials: input.credentials,
      targetType: 'post',
      content: { text: input.text },
      media: [],
      thread: [],
      providerOptions: { replyToId: input.providerConversationId, visibility: 'public' },
      idempotencyKey: `${input.providerConversationId}:${Date.now()}`,
    });
    if (!result.success) throw new Error(result.error?.message || 'Mastodon reply failed');
    return { providerMessageId: result.providerPublicationId || '' };
  }

  async listRecentComments(input: ListRecentCommentsInput): Promise<ProviderInboxComment[]> {
    const notes = await new MastodonClient(
      String(input.credentials.tokenMetadata?.instance || ''),
      input.credentials.accessToken
    ).notifications();
    return notes.map((item: any) => ({
      provider: 'mastodon',
      providerAccountId: input.account.providerAccountId,
      providerConversationId: String(item.status?.id || item.id),
      providerMessageId: String(item.id),
      customer: {
        id: String(item.account?.id || item.id),
        name: item.account?.display_name || item.account?.username || 'Mastodon',
        handle: item.account?.acct || '',
      },
      text: item.status?.content?.replace(/<[^>]+>/g, '') || item.type,
      sentAt: new Date(item.created_at || Date.now()),
    }));
  }
}
