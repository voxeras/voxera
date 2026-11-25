import { createHash, randomBytes, type JsonWebKey } from 'crypto';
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
import { BlueskyClient, graphemeLength, type BlueskySession } from './bluesky-client';
import { createDpopKey, dpopFetch, jwkThumbprint } from './dpop';

const ENTRYWAY = 'https://bsky.social';

export class BlueskyProviderAdapter extends BaseSocialProviderAdapter<ProviderBaseConfig> {
  constructor(config?: ProviderBaseConfig) {
    super('bluesky', 'Bluesky', config);
  }

  isConfigured() {
    return true;
  }

  getInfo(): ProviderInfo {
    return {
      provider: 'bluesky',
      displayName: 'Bluesky',
      description: 'Connect a Bluesky account to post, reply, like, and repost.',
      authMethod: 'oauth2',
      supportedAccountTypes: ['bluesky_user'],
      features: {
        publishing: true,
        analytics: true,
        webhooks: false,
        tokenRefresh: true,
        accountDiscovery: true,
      },
      documentationUrl: 'https://docs.bsky.app/docs/advanced-guides/oauth-client',
    };
  }

  async prepareOAuth() {
    const codeVerifier = randomBytes(32).toString('base64url');
    const key = createDpopKey();
    return {
      codeVerifier,
      oauthContext: {
        dpopPrivateJwk: JSON.stringify(key.privateJwk),
        dpopPublicJwk: JSON.stringify(key.publicJwk),
      },
    };
  }

  async getAuthorizationUrl(params: OAuthAuthorizationParams): Promise<string> {
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';
    const privateJwk = JSON.parse(params.oauthContext?.dpopPrivateJwk || '{}') as JsonWebKey;
    const publicJwk = JSON.parse(params.oauthContext?.dpopPublicJwk || '{}') as JsonWebKey;
    const metadata = await this.authorizationServer();
    const clientId = this.clientId(redirectUri);
    const codeChallenge = params.codeChallenge
      || createHash('sha256').update('').digest('base64url');
    const body = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: redirectUri,
      scope: 'atproto transition:generic',
      state: params.state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      dpop_jkt: jwkThumbprint(publicJwk),
    });
    const response = await dpopFetch(metadata.pushed_authorization_request_endpoint, { privateJwk, publicJwk }, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const data = await readJson(response);
    if (!response.ok || !data.request_uri) {
      throw new SocialOAuthFailedError(data.error_description || data.error || 'Bluesky authorization could not start');
    }
    const query = new URLSearchParams({ client_id: clientId, request_uri: data.request_uri });
    return `${metadata.authorization_endpoint}?${query.toString()}`;
  }

  async exchangeAuthorizationCode(params: OAuthCallbackParams): Promise<OAuthTokens> {
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';
    const privateJwk = JSON.parse(params.oauthContext?.dpopPrivateJwk || '{}') as JsonWebKey;
    const publicJwk = JSON.parse(params.oauthContext?.dpopPublicJwk || '{}') as JsonWebKey;
    const metadata = await this.authorizationServer();
    const response = await dpopFetch(metadata.token_endpoint, { privateJwk, publicJwk }, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: params.code,
        redirect_uri: redirectUri,
        client_id: this.clientId(redirectUri),
        code_verifier: params.codeVerifier || '',
      }),
    });
    const data = await readJson(response);
    if (!response.ok) {
      throw new SocialOAuthFailedError(data.error_description || data.error || 'Bluesky token exchange failed');
    }
    const did = String(data.sub || '');
    const pds = await resolvePds(did);
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
      scope: data.scope,
      rawResponse: { did, pds, privateJwk, publicJwk },
    };
  }

  async discoverAccounts(params: DiscoverAccountsParams): Promise<DiscoveryResult> {
    const session = sessionFromCredentials(params.credentials);
    const client = new BlueskyClient(session);
    const profile = await client.profile();
    const scopes = params.credentials.scopes || ['atproto', 'transition:generic'];
    const account = {
      provider: 'bluesky' as const,
      providerAccountId: session.did,
      providerAccountType: 'bluesky_user' as const,
      username: profile.handle || session.did,
      displayName: profile.displayName || profile.handle || 'Bluesky',
      profilePictureUrl: profile.avatar || null,
      profileUrl: profile.handle ? `https://bsky.app/profile/${profile.handle}` : null,
      metadata: { did: session.did, pds: session.pds, handle: profile.handle },
      capabilities: resolveAccountCapabilities('bluesky', 'bluesky_user', scopes),
    };
    return {
      accounts: [account],
      primaryCredentials: {
        ...params.credentials,
        tokenMetadata: {
          ...(params.credentials.tokenMetadata || {}),
          did: session.did,
          pds: session.pds,
          dpopPrivateJwk: session.privateJwk,
          dpopPublicJwk: session.publicJwk,
        },
      },
    };
  }

  async refreshCredentials(credentials: RawCredentials): Promise<RawCredentials> {
    const session = sessionFromCredentials(credentials);
    if (!credentials.refreshToken) throw new SocialOAuthFailedError('Bluesky refresh token is missing');
    const metadata = await this.authorizationServer();
    const response = await dpopFetch(metadata.token_endpoint, session, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: credentials.refreshToken,
        client_id: this.clientId(this.config?.redirectUri || ''),
      }),
    });
    const data = await readJson(response);
    if (!response.ok) throw new SocialOAuthFailedError(data.error_description || 'Bluesky token refresh failed');
    return {
      ...credentials,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || credentials.refreshToken,
      expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : credentials.expiresAt,
    };
  }

  async validateCredentials(credentials: RawCredentials) {
    try {
      await new BlueskyClient(sessionFromCredentials(credentials)).profile();
      return { isValid: true };
    } catch (error: any) {
      return { isValid: false, error: error.message };
    }
  }

  async publish(input: PublishInput): Promise<PublishResult> {
    try {
      const text = input.content.text || '';
      if (graphemeLength(text) > 300) {
        return publishFailure('BLUESKY_TEXT_LIMIT', 'Bluesky posts are limited to 300 characters.', 'validation');
      }
      const client = new BlueskyClient(sessionFromCredentials(input.credentials));
      const record: Record<string, unknown> = {
        $type: 'app.bsky.feed.post',
        text,
        createdAt: new Date().toISOString(),
      };
      const replyUri = String(input.providerOptions.replyUri || '');
      const replyCid = String(input.providerOptions.replyCid || '');
      if (replyUri && replyCid) {
        record.reply = { root: { uri: replyUri, cid: replyCid }, parent: { uri: replyUri, cid: replyCid } };
      }
      const images = input.media.filter((item) => item.mediaType === 'image').map((item) => item.url);
      if (images.length) {
        const uploaded = await client.uploadImages(images);
        record.embed = { $type: 'app.bsky.embed.images', images: uploaded };
      } else if (input.content.linkUrl) {
        const url = input.content.linkUrl;
        record.embed = {
          $type: 'app.bsky.embed.external',
          external: { uri: url, title: new URL(url).hostname, description: url },
        };
      }
      const created = await client.createRecord('app.bsky.feed.post', record);
      const rkey = String(created.uri || '').split('/').pop();
      return {
        success: true,
        providerPublicationId: rkey || created.uri,
        providerPublicationUrl: `https://bsky.app/profile/${input.account.username || 'me'}/post/${rkey}`,
      };
    } catch (error: any) {
      return publishFailure('BLUESKY_PUBLISH_FAILED', error.message || 'Bluesky publish failed', categorizeHttpStatus(error.status || 500), error.details);
    }
  }

  async sendReply(input: SendReplyInput): Promise<SendReplyResult> {
    const [uri, cid] = input.providerConversationId.split('|');
    const result = await this.publish({
      account: input.account,
      credentials: input.credentials,
      targetType: 'post',
      content: { text: input.text },
      media: [],
      thread: [],
      providerOptions: { replyUri: uri, replyCid: cid },
      idempotencyKey: `${uri}:${Date.now()}`,
    });
    if (!result.success) throw new Error(result.error?.message || 'Bluesky reply failed');
    return { providerMessageId: result.providerPublicationId || '' };
  }

  async listRecentComments(input: ListRecentCommentsInput): Promise<ProviderInboxComment[]> {
    const client = new BlueskyClient(sessionFromCredentials(input.credentials));
    const notes = await client.notifications();
    return notes.map((item: any) => ({
      provider: 'bluesky',
      providerAccountId: input.account.providerAccountId,
      providerConversationId: `${item.uri}|${item.cid}`,
      providerMessageId: item.uri,
      customer: {
        id: item.author?.did || item.uri,
        name: item.author?.displayName || item.author?.handle || 'Bluesky',
        handle: item.author?.handle || '',
      },
      text: item.record?.text || item.reason,
      sentAt: new Date(item.indexedAt || Date.now()),
    }));
  }

  private clientId(redirectUri: string) {
    try {
      const url = new URL(redirectUri);
      if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
        const query = new URLSearchParams({
          redirect_uri: redirectUri,
          scope: 'atproto transition:generic',
        });
        return `http://localhost?${query.toString()}`;
      }
    } catch {
      // Fall through to the hosted client metadata document.
    }
    return redirectUri.replace(/\/callback$/, '/client-metadata');
  }

  private async authorizationServer() {
    const response = await fetch(`${ENTRYWAY}/.well-known/oauth-authorization-server`);
    const data = await readJson(response);
    if (!response.ok) throw new SocialOAuthFailedError('Bluesky authorization server metadata is unavailable');
    return data as {
      authorization_endpoint: string;
      token_endpoint: string;
      pushed_authorization_request_endpoint: string;
    };
  }
}

async function resolvePds(did: string) {
  if (!did) return ENTRYWAY;
  const response = await fetch(`https://plc.directory/${encodeURIComponent(did)}`);
  const data = await readJson(response);
  const service = (data.service || []).find((item: any) => item.id === '#atproto_pds' || item.type === 'AtprotoPersonalDataServer');
  return service?.serviceEndpoint || ENTRYWAY;
}

export function sessionFromCredentials(credentials: RawCredentials): BlueskySession {
  const meta = credentials.tokenMetadata || {};
  const raw = (credentials as any).rawResponse || {};
  const privateJwk = (meta.dpopPrivateJwk || raw.privateJwk) as JsonWebKey;
  const publicJwk = (meta.dpopPublicJwk || raw.publicJwk) as JsonWebKey;
  if (!privateJwk || !credentials.accessToken) {
    throw new SocialOAuthFailedError('Bluesky credentials are missing the DPoP key');
  }
  return {
    accessToken: credentials.accessToken,
    refreshToken: credentials.refreshToken,
    did: String(meta.did || raw.did || ''),
    pds: String(meta.pds || raw.pds || ENTRYWAY),
    privateJwk,
    publicJwk,
  };
}
