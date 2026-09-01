// Social provider types and capability definitions

import type { SocialProviderType } from './models';

export interface ProviderCapabilities {
  publishing: boolean;
  scheduling: boolean;
  stories: boolean;
  reels: boolean;
  carousels: boolean;
  threads: boolean;
  comments: boolean;
  directMessages: boolean;
  mentions: boolean;
  analytics: boolean;
  webhooks: boolean;
  videoUpload: boolean;
  multiImage: boolean;
  linkPreviews: boolean;
  hashtags: boolean;
  maxTextLength: number;
  maxImages: number;
  maxVideoLengthSeconds: number;
  supportedMediaTypes: string[];
}

export interface SocialProfile {
  id: string;
  name: string;
  handle: string | null;
  avatar: string | null;
  accountType: string;
  metadata: Record<string, unknown>;
}

export interface SocialTokens {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
  scopes: string[];
}

export interface CreatePostParams {
  text: string;
  mediaUrls?: string[];
  providerSpecific?: Record<string, unknown>;
}

export interface ProviderPostResult {
  success: boolean;
  providerPostId: string | null;
  providerPostUrl: string | null;
  error: string | null;
}

/** Provider capability matrix type — maps provider to its capabilities */
export type ProviderCapabilityMap = Record<SocialProviderType, ProviderCapabilities>;
