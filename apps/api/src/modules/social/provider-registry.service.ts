import { ProviderRegistry } from '@voxera/social';
import type { ProviderConfigs } from '@voxera/social';

export { ProviderRegistry };

export function createProviderRegistry(): ProviderRegistry {
  // OAuth callbacks must point at this API. Render provides RENDER_EXTERNAL_URL; API_URL is
  // the documented override. No hardcoded production host: it breaks every other environment.
  const apiBaseUrl = (
    process.env.API_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    process.env.API_BASE_URL ||
    `http://localhost:${process.env.PORT || 4000}`
  ).replace(/\/+$/, '');

  const instagramAppId = process.env.INSTAGRAM_CLIENT_ID || process.env.INSTAGRAM_APP_ID || '';
  const metaAppId = process.env.META_CLIENT_ID || process.env.FACEBOOK_CLIENT_ID || '';

  const configs: ProviderConfigs = {
    meta: {
      clientId: process.env.META_CLIENT_ID || '',
      clientSecret: process.env.META_CLIENT_SECRET || '',
      redirectUri:
        process.env.META_REDIRECT_URI || `${apiBaseUrl}/api/v1/social/meta/callback`,
      webhookSecret: process.env.META_WEBHOOK_APP_SECRET || process.env.META_CLIENT_SECRET || '',
      webhookVerifyToken: process.env.META_WEBHOOK_VERIFY_TOKEN || 'voxera-meta-verify-token',
    },
    instagram: {
      clientId: instagramAppId || metaAppId,
      clientSecret:
        process.env.INSTAGRAM_CLIENT_SECRET ||
        process.env.INSTAGRAM_APP_SECRET ||
        process.env.META_CLIENT_SECRET ||
        '',
      redirectUri:
        process.env.INSTAGRAM_REDIRECT_URI || `${apiBaseUrl}/api/v1/social/instagram/callback`,
      useInstagramLogin: Boolean(instagramAppId && instagramAppId !== metaAppId),
      webhookSecret:
        process.env.INSTAGRAM_WEBHOOK_SECRET || process.env.META_WEBHOOK_APP_SECRET || process.env.META_CLIENT_SECRET || '',
      webhookVerifyToken:
        process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN ||
        process.env.META_WEBHOOK_VERIFY_TOKEN ||
        'voxera-instagram-verify-token',
    },
    facebook: {
      clientId: process.env.FACEBOOK_CLIENT_ID || process.env.META_CLIENT_ID || '',
      clientSecret: process.env.FACEBOOK_CLIENT_SECRET || process.env.META_CLIENT_SECRET || '',
      redirectUri:
        process.env.FACEBOOK_REDIRECT_URI || `${apiBaseUrl}/api/v1/social/facebook/callback`,
      webhookSecret:
        process.env.FACEBOOK_WEBHOOK_SECRET || process.env.META_WEBHOOK_APP_SECRET || process.env.META_CLIENT_SECRET || '',
      webhookVerifyToken:
        process.env.FACEBOOK_WEBHOOK_VERIFY_TOKEN ||
        process.env.META_WEBHOOK_VERIFY_TOKEN ||
        'voxera-facebook-verify-token',
    },
    linkedin: {
      clientId: process.env.LINKEDIN_CLIENT_ID || '',
      clientSecret: process.env.LINKEDIN_CLIENT_SECRET || '',
      redirectUri:
        process.env.LINKEDIN_REDIRECT_URI ||
        `${apiBaseUrl}/api/v1/social/linkedin/callback`,
      // Turn on after LinkedIn approves Community Management API access: adds company Page scopes.
      additionalSettings: { organizationAccess: process.env.LINKEDIN_ORGANIZATION_ACCESS === 'true' },
    },
    x: {
      clientId: process.env.X_CLIENT_ID || '',
      clientSecret: process.env.X_CLIENT_SECRET || '',
      redirectUri:
        process.env.X_REDIRECT_URI || `${apiBaseUrl}/api/v1/social/x/callback`,
    },
    youtube: {
      clientId: process.env.YOUTUBE_CLIENT_ID || '',
      clientSecret: process.env.YOUTUBE_CLIENT_SECRET || '',
      redirectUri:
        process.env.YOUTUBE_REDIRECT_URI || `${apiBaseUrl}/api/v1/social/youtube/callback`,
    },
    tiktok: {
      clientId: process.env.TIKTOK_CLIENT_ID || '',
      clientSecret: process.env.TIKTOK_CLIENT_SECRET || '',
      redirectUri:
        process.env.TIKTOK_REDIRECT_URI || `${apiBaseUrl}/api/v1/social/tiktok/callback`,
    },
    pinterest: {
      clientId: process.env.PINTEREST_CLIENT_ID || '',
      clientSecret: process.env.PINTEREST_CLIENT_SECRET || '',
      redirectUri:
        process.env.PINTEREST_REDIRECT_URI ||
        `${apiBaseUrl}/api/v1/social/pinterest/callback`,
    },
    threads: {
      clientId: process.env.THREADS_CLIENT_ID || '',
      clientSecret: process.env.THREADS_CLIENT_SECRET || '',
      redirectUri:
        process.env.THREADS_REDIRECT_URI || `${apiBaseUrl}/api/v1/social/threads/callback`,
    },
    bluesky: {
      clientId: 'voxera',
      clientSecret: 'voxera',
      redirectUri: process.env.BLUESKY_REDIRECT_URI || `${apiBaseUrl}/api/v1/social/bluesky/callback`,
    },
    reddit: {
      clientId: process.env.REDDIT_CLIENT_ID || '',
      clientSecret: process.env.REDDIT_CLIENT_SECRET || '',
      redirectUri: process.env.REDDIT_REDIRECT_URI || `${apiBaseUrl}/api/v1/social/reddit/callback`,
    },
    google_business: {
      clientId: process.env.GOOGLE_BUSINESS_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_BUSINESS_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET || '',
      redirectUri:
        process.env.GOOGLE_BUSINESS_REDIRECT_URI || `${apiBaseUrl}/api/v1/social/google_business/callback`,
    },
    mastodon: {
      clientId: 'voxera',
      clientSecret: 'voxera',
      redirectUri: process.env.MASTODON_REDIRECT_URI || `${apiBaseUrl}/api/v1/social/mastodon/callback`,
    },
    whatsapp: {
      clientId: process.env.WHATSAPP_CLIENT_ID || process.env.META_CLIENT_ID || '',
      clientSecret: process.env.WHATSAPP_CLIENT_SECRET || process.env.META_CLIENT_SECRET || '',
      redirectUri: process.env.WHATSAPP_REDIRECT_URI || `${apiBaseUrl}/api/v1/social/whatsapp/callback`,
    },
  };

  return new ProviderRegistry(configs);
}

export const providerRegistry = createProviderRegistry();
