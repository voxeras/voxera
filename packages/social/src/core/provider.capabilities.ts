import type { AccountCapabilities, SocialAccountType } from './account.types';
import type { SocialProvider } from './provider.types';

export function createDefaultCapabilities(
  overrides?: Partial<AccountCapabilities>
): AccountCapabilities {
  return {
    'content.publish': false,
    'content.text': false,
    'content.image': false,
    'content.video': false,
    'content.short_video': false,
    'content.carousel': false,
    'content.story': false,
    'content.thread': false,
    'comments.read': false,
    'comments.reply': false,
    'comments.moderate': false,
    'messages.read': false,
    'messages.reply': false,
    'mentions.read': false,
    'analytics.read': false,
    'account.read': true,
    'webhooks.receive': false,
    'credential.refresh': false,
    maxTextLength: 2000,
    maxImages: 4,
    maxVideoLengthSeconds: 60,
    supportedMediaTypes: ['image/jpeg', 'image/png'],
    ...overrides,
  };
}

export function resolveAccountCapabilities(
  provider: SocialProvider | string,
  accountType: SocialAccountType | string,
  grantedScopes: string[] = []
): AccountCapabilities {
  const normProvider =
    provider === 'instagram' || provider === 'facebook'
      ? 'meta'
      : provider === 'twitter'
      ? 'x'
      : provider;
  const normAccountType =
    provider === 'instagram'
      ? 'instagram_business'
      : provider === 'facebook'
      ? 'facebook_page'
      : accountType;

  switch (normProvider) {
    case 'meta':
      if (normAccountType === 'instagram_business' || normAccountType === 'instagram_creator') {
        return createDefaultCapabilities({
          'content.publish': true,
          'content.text': true,
          'content.image': true,
          'content.video': true,
          'content.short_video': true, // Reels
          'content.carousel': true,
          'content.story': true,
          'comments.read': true,
          'comments.reply': true,
          'comments.moderate': true,
          'messages.read':
            grantedScopes.includes('instagram_manage_messages') ||
            grantedScopes.includes('instagram_business_manage_messages'),
          'messages.reply':
            grantedScopes.includes('instagram_manage_messages') ||
            grantedScopes.includes('instagram_business_manage_messages'),
          'mentions.read': true,
          'analytics.read': true,
          'webhooks.receive': true,
          'credential.refresh': true,
          maxTextLength: 2200,
          maxImages: 10,
          maxVideoLengthSeconds: 3600,
          supportedMediaTypes: ['image/jpeg', 'image/png', 'video/mp4', 'video/quicktime'],
        });
      }
      // Facebook Page
      return createDefaultCapabilities({
        'content.publish': true,
        'content.text': true,
        'content.image': true,
        'content.video': true,
        'content.short_video': true,
        'content.carousel': true,
        'content.story': true,
        'comments.read': true,
        'comments.reply': true,
        'comments.moderate': true,
        'messages.read': grantedScopes.includes('pages_messaging'),
        'messages.reply': grantedScopes.includes('pages_messaging'),
        'mentions.read': true,
        'analytics.read': true,
        'webhooks.receive': true,
        'credential.refresh': true,
        maxTextLength: 63206,
        maxImages: 10,
        maxVideoLengthSeconds: 14400,
        supportedMediaTypes: ['image/jpeg', 'image/png', 'video/mp4', 'video/quicktime'],
      });

    case 'linkedin':
      return createDefaultCapabilities({
        'content.publish': true,
        'content.text': true,
        'content.image': true,
        'content.video': true,
        'content.carousel': true, // Multi-image / Document
        'comments.read': true,
        'comments.reply': true,
        'analytics.read': true,
        'webhooks.receive': false,
        'credential.refresh': true,
        maxTextLength: 3000,
        maxImages: 9,
        maxVideoLengthSeconds: 600,
        supportedMediaTypes: ['image/jpeg', 'image/png', 'video/mp4'],
      });

    case 'x':
      return createDefaultCapabilities({
        'content.publish': true,
        'content.text': true,
        'content.image': true,
        'content.video': true,
        'content.thread': true,
        'comments.read': true,
        'comments.reply': true,
        'mentions.read': true,
        'analytics.read': true,
        'webhooks.receive': true,
        'credential.refresh': true,
        maxTextLength: 280,
        maxImages: 4,
        maxVideoLengthSeconds: 140,
        supportedMediaTypes: ['image/jpeg', 'image/png', 'image/gif', 'video/mp4'],
      });

    case 'youtube':
      return createDefaultCapabilities({
        'content.publish': true,
        'content.text': true,
        'content.image': true,
        'content.video': true,
        'content.short_video': true, // Shorts
        'comments.read': true,
        'comments.reply': true,
        'analytics.read': true,
        'webhooks.receive': true,
        'credential.refresh': true,
        maxTextLength: 5000,
        maxImages: 4,
        maxVideoLengthSeconds: 43200,
        supportedMediaTypes: ['image/jpeg', 'image/png', 'video/mp4', 'video/quicktime', 'video/avi'],
      });

    case 'tiktok':
      return createDefaultCapabilities({
        'content.publish': true,
        'content.video': true,
        'content.short_video': true,
        'comments.read': true,
        'comments.reply': true,
        'analytics.read': true,
        'webhooks.receive': true,
        'credential.refresh': true,
        maxTextLength: 2200,
        maxImages: 0,
        maxVideoLengthSeconds: 600,
        supportedMediaTypes: ['video/mp4', 'video/quicktime'],
      });

    case 'pinterest':
      return createDefaultCapabilities({
        'content.publish': true,
        'content.image': true,
        'content.video': true,
        'analytics.read': true,
        'webhooks.receive': false,
        'credential.refresh': true,
        maxTextLength: 500,
        maxImages: 1,
        maxVideoLengthSeconds: 900,
        supportedMediaTypes: ['image/jpeg', 'image/png', 'video/mp4'],
      });

    case 'threads':
      return createDefaultCapabilities({
        'content.publish': true,
        'content.text': true,
        'content.image': true,
        'content.video': true,
        'content.carousel': true,
        'comments.read': true,
        'comments.reply': true,
        'analytics.read': true,
        'webhooks.receive': true,
        'credential.refresh': true,
        maxTextLength: 500,
        maxImages: 10,
        maxVideoLengthSeconds: 300,
        supportedMediaTypes: ['image/jpeg', 'image/png', 'video/mp4'],
      });

    case 'bluesky':
      return createDefaultCapabilities({
        'content.publish': true,
        'content.text': true,
        'content.image': true,
        'content.carousel': true,
        'comments.read': true,
        'comments.reply': true,
        'mentions.read': true,
        'analytics.read': true,
        'credential.refresh': true,
        maxTextLength: 300,
        maxImages: 4,
        maxVideoLengthSeconds: 0,
        supportedMediaTypes: ['image/jpeg', 'image/png'],
      });

    case 'reddit':
      return createDefaultCapabilities({
        'content.publish': true,
        'content.text': true,
        'content.image': true,
        'content.video': true,
        'content.carousel': true,
        'comments.read': true,
        'comments.reply': true,
        'comments.moderate': grantedScopes.some((scope) => scope.includes('mod')),
        'messages.read': true,
        'messages.reply': true,
        'mentions.read': true,
        'analytics.read': true,
        'credential.refresh': true,
        maxTextLength: 40000,
        maxImages: 20,
        maxVideoLengthSeconds: 900,
        supportedMediaTypes: ['image/jpeg', 'image/png', 'image/gif', 'video/mp4'],
      });

    case 'google_business':
      return createDefaultCapabilities({
        'content.publish': true,
        'content.text': true,
        'content.image': true,
        'comments.read': true,
        'comments.reply': true,
        'analytics.read': true,
        'credential.refresh': true,
        maxTextLength: 1500,
        maxImages: 1,
        maxVideoLengthSeconds: 0,
        supportedMediaTypes: ['image/jpeg', 'image/png'],
      });

    case 'mastodon':
      return createDefaultCapabilities({
        'content.publish': true,
        'content.text': true,
        'content.image': true,
        'content.video': true,
        'content.carousel': true,
        'comments.read': true,
        'comments.reply': true,
        'messages.read': true,
        'messages.reply': true,
        'mentions.read': true,
        'analytics.read': true,
        'credential.refresh': true,
        maxTextLength: 500,
        maxImages: 4,
        maxVideoLengthSeconds: 300,
        supportedMediaTypes: ['image/jpeg', 'image/png', 'image/gif', 'video/mp4'],
      });

    case 'whatsapp':
      return createDefaultCapabilities({
        'messages.read': true,
        'messages.reply': true,
        'webhooks.receive': true,
        'credential.refresh': true,
        maxTextLength: 4096,
        maxImages: 1,
        maxVideoLengthSeconds: 0,
        supportedMediaTypes: ['image/jpeg', 'image/png', 'video/mp4'],
      });

    case 'telegram':
      return createDefaultCapabilities({
        'content.publish': true,
        'content.text': true,
        'content.image': true,
        'content.video': true,
        'content.carousel': true,
        'comments.read': true,
        'comments.reply': true,
        'analytics.read': true,
        maxTextLength: 4096,
        maxImages: 10,
        maxVideoLengthSeconds: 3600,
        supportedMediaTypes: ['image/jpeg', 'image/png', 'image/gif', 'video/mp4'],
      });

    default:
      return createDefaultCapabilities();
  }
}
