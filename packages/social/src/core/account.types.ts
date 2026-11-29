import type { SocialProvider } from './provider.types';

export type SocialAccountType =
  | 'facebook_page'
  | 'instagram_business'
  | 'instagram_creator'
  | 'linkedin_profile'
  | 'linkedin_organization'
  | 'x_user'
  | 'youtube_channel'
  | 'tiktok_creator'
  | 'tiktok_business'
  | 'pinterest_user'
  | 'pinterest_board'
  | 'threads_user'
  | 'bluesky_user'
  | 'reddit_user'
  | 'google_business_location'
  | 'mastodon_user'
  | 'whatsapp_number'
  | 'telegram_channel'
  | 'generic_account';

export type AccountStatus =
  | 'pending'
  | 'active'
  | 'expired'
  | 'invalid'
  | 'error'
  | 'disconnected';

export interface AccountCapabilities {
  // Publishing Capabilities
  'content.publish': boolean;
  'content.text': boolean;
  'content.image': boolean;
  'content.video': boolean;
  'content.short_video': boolean; // Reels / Shorts / TikTok
  'content.carousel': boolean;
  'content.story': boolean;
  'content.thread': boolean;

  // Interaction Capabilities
  'comments.read': boolean;
  'comments.reply': boolean;
  'comments.moderate': boolean;
  'messages.read': boolean;
  'messages.reply': boolean;
  'mentions.read': boolean;

  // Analytics & Webhook Capabilities
  'analytics.read': boolean;
  'account.read': boolean;
  'webhooks.receive': boolean;

  // Credential Capabilities
  'credential.refresh': boolean;

  // Platform Specific Limits
  maxTextLength: number;
  maxImages: number;
  maxVideoLengthSeconds: number;
  supportedMediaTypes: string[];
}

export interface DiscoveredSocialAccount {
  provider: SocialProvider;
  providerAccountId: string;
  providerAccountType: SocialAccountType;
  username: string;
  displayName: string;
  profilePictureUrl: string | null;
  profileUrl: string | null;
  metadata: Record<string, unknown>;
  capabilities: AccountCapabilities;
  connectionMetadata?: Record<string, unknown>;
  requiresDedicatedToken?: boolean;
}

export interface CanonicalSocialAccount {
  id: string;
  organizationId: string;
  provider: SocialProvider;
  providerAccountId: string;
  providerAccountType: SocialAccountType;
  username: string;
  displayName: string;
  profilePictureUrl: string | null;
  profileUrl: string | null;
  metadata: Record<string, unknown>;
  capabilities: AccountCapabilities;
  status: AccountStatus;
  connectedAt: Date;
  disconnectedAt: Date | null;
  lastSyncedAt: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}
