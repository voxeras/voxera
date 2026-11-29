export type SocialProvider =
  | 'meta'
  | 'instagram'
  | 'facebook'
  | 'threads'
  | 'linkedin'
  | 'x'
  | 'twitter'
  | 'youtube'
  | 'tiktok'
  | 'pinterest'
  | 'bluesky'
  | 'reddit'
  | 'google_business'
  | 'mastodon'
  | 'whatsapp'
  | 'telegram';

export interface ProviderBaseConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  scopes?: string[];
  webhookSecret?: string;
  webhookVerifyToken?: string;
  apiVersion?: string;
  /** Instagram Login (instagram.com) requires the Instagram App ID, not the Facebook App ID. */
  useInstagramLogin?: boolean;
  additionalSettings?: Record<string, unknown>;
}

export type ProviderConfigs = Partial<Record<SocialProvider, ProviderBaseConfig>>;

export interface ProviderInfo {
  provider: SocialProvider;
  displayName: string;
  description: string;
  iconUrl?: string;
  authMethod: 'oauth2' | 'oauth1' | 'api_key';
  supportedAccountTypes: string[];
  features: {
    publishing: boolean;
    analytics: boolean;
    webhooks: boolean;
    tokenRefresh: boolean;
    accountDiscovery: boolean;
  };
  documentationUrl?: string;
}
