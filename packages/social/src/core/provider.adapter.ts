import type { SocialProvider, ProviderBaseConfig, ProviderInfo } from './provider.types';
import type { OAuthAuthorizationParams, OAuthCallbackParams, OAuthTokens } from './oauth.types';
import type { DiscoverAccountsParams, DiscoveryResult } from './discovery.types';
import type { RawCredentials } from './credential.types';
import type {
  WebhookVerificationParams,
  WebhookVerificationResult,
  NormalizedWebhookEvent,
} from './webhook.types';
import type { ProviderRateLimitState } from './rate-limit.types';
import type {
  PublishInput,
  PublishResult,
  PublishStatusInput,
  PublishStatusResult,
  ReconciliationInput,
  ReconciliationResult,
  SendReplyInput,
  SendReplyResult,
  FetchPostInsightsInput,
  PostInsights,
  ListRecentCommentsInput,
  ProviderInboxComment,
} from './publishing.types';

export interface SocialProviderAdapter {
  readonly provider: SocialProvider;
  readonly displayName: string;

  /** Checks if the adapter has valid credentials configured in the environment */
  isConfigured(): boolean;

  /** Returns provider metadata, supported account types, and feature matrix */
  getInfo(): ProviderInfo;

  /** Builds PKCE material or a per-server app registration before the state is signed. */
  prepareOAuth?(input: { context?: Record<string, string> }): Promise<{
    codeVerifier?: string;
    oauthContext?: Record<string, string>;
  }>;

  /** Generates the provider's OAuth 2.0 authorization redirect URL */
  getAuthorizationUrl(params: OAuthAuthorizationParams): Promise<string>;

  /** Exchanges the authorization code for provider access & refresh tokens */
  exchangeAuthorizationCode(params: OAuthCallbackParams): Promise<OAuthTokens>;

  /** Discovers all accessible social profiles, pages, and channels */
  discoverAccounts(params: DiscoverAccountsParams): Promise<DiscoveryResult>;

  /** Refreshes an expiring access token using a refresh token or provider refresh endpoint */
  refreshCredentials(credentials: RawCredentials): Promise<RawCredentials>;

  /** Revokes credentials upon disconnect if supported by the provider API */
  revokeCredentials?(credentials: RawCredentials): Promise<boolean>;

  /** Validates live credential connectivity against the provider's API */
  validateCredentials(credentials: RawCredentials): Promise<{ isValid: boolean; error?: string }>;

  /** Executes publication to the destination social network */
  publish(input: PublishInput): Promise<PublishResult>;

  /** Sends an inbox reply to an existing provider conversation */
  sendReply?(input: SendReplyInput): Promise<SendReplyResult>;

  /** Fetches live insights for a published post/video */
  fetchPostInsights?(input: FetchPostInsightsInput): Promise<PostInsights>;

  /** Polls recent comments for inbox ingest (YouTube and similar) */
  listRecentComments?(input: ListRecentCommentsInput): Promise<ProviderInboxComment[]>;

  /** Retrieves the live processing or published status from the provider */
  getPublishStatus(input: PublishStatusInput): Promise<PublishStatusResult>;

  /** Safely reconciles uncertain publication status following network drops or crashes */
  reconcilePublication(input: ReconciliationInput): Promise<ReconciliationResult>;

  /** Verifies incoming webhook authenticity and handles challenge responses */
  verifyWebhook?(params: WebhookVerificationParams): Promise<WebhookVerificationResult>;

  /** Parses and normalizes incoming provider webhook payloads */
  parseWebhookEvent?(
    payload: unknown,
    rawBody: string | Buffer
  ): Promise<NormalizedWebhookEvent[]>;

  /** Subscribes a connected Page or Instagram account to app webhooks */
  subscribeAppWebhooks?(input: {
    credentials: RawCredentials;
    account: {
      providerAccountId: string;
      providerAccountType: string;
      linkedFacebookPageId?: string;
    };
  }): Promise<{ subscribed: boolean; error?: string }>;

  /** Returns the current rate limit status for the provider */
  getRateLimitState?(account?: { id: string; providerAccountId: string }): Promise<ProviderRateLimitState | null>;
}

export abstract class BaseSocialProviderAdapter<
  TConfig extends Partial<ProviderBaseConfig> = Partial<ProviderBaseConfig>,
> implements SocialProviderAdapter
{
  constructor(
    public readonly provider: SocialProvider,
    public readonly displayName: string,
    protected readonly config?: TConfig
  ) {}

  isConfigured(): boolean {
    return Boolean(this.config?.clientId && this.config?.clientSecret);
  }

  abstract getInfo(): ProviderInfo;
  abstract getAuthorizationUrl(params: OAuthAuthorizationParams): Promise<string>;
  abstract exchangeAuthorizationCode(params: OAuthCallbackParams): Promise<OAuthTokens>;
  abstract discoverAccounts(params: DiscoverAccountsParams): Promise<DiscoveryResult>;
  abstract refreshCredentials(credentials: RawCredentials): Promise<RawCredentials>;
  abstract validateCredentials(
    credentials: RawCredentials
  ): Promise<{ isValid: boolean; error?: string }>;

  abstract publish(input: PublishInput): Promise<PublishResult>;

  async getPublishStatus(input: PublishStatusInput): Promise<PublishStatusResult> {
    return {
      status: 'published',
      url: `https://${this.provider}.com/post/${input.providerPublicationId}`,
    };
  }

  async reconcilePublication(input: ReconciliationInput): Promise<ReconciliationResult> {
    if (input.providerPublicationId) {
      return {
        reconciled: true,
        status: 'published',
        providerPublicationId: input.providerPublicationId,
        providerPublicationUrl: `https://${this.provider}.com/post/${input.providerPublicationId}`,
        confidence: 'high',
      };
    }
    return {
      reconciled: false,
      status: 'unresolved',
      confidence: 'low',
    };
  }
}
