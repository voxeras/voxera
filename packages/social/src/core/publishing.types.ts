import type { RawCredentials } from './credential.types';
import type { ProviderRateLimitState } from './rate-limit.types';

export type ErrorCategory =
  | 'transient'
  | 'rate_limited'
  | 'credential'
  | 'validation'
  | 'provider_rejected'
  | 'media'
  | 'network_uncertain'
  | 'permanent'
  | 'internal';

export interface PublishMediaItem {
  id: string;
  url: string;
  mediaType: 'image' | 'video' | 'audio' | 'document';
  mimeType: string;
  width?: number;
  height?: number;
  durationSeconds?: number | null;
  altText?: string;
}

export interface PublishThreadItem {
  position: number;
  text: string;
  media?: Array<{ id: string; url: string; mediaType: string }>;
  providerOptions?: Record<string, unknown>;
}

export interface PublishContent {
  text: string;
  hashtags?: string[];
  linkUrl?: string | null;
  linkPreviewId?: string | null;
}

export interface PublishAccountContext {
  id: string;
  providerAccountId: string;
  providerAccountType: string;
  username?: string;
  displayName?: string;
}

export interface PublishInput {
  account: PublishAccountContext;
  credentials: RawCredentials;
  targetType: string;
  content: PublishContent;
  media: PublishMediaItem[];
  thread: PublishThreadItem[];
  providerOptions: Record<string, unknown>;
  idempotencyKey: string;
}

export interface PublishExecutionStep {
  step: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'skipped';
  providerStepId?: string;
  error?: string;
}

export interface PublishResult {
  success: boolean;
  providerPublicationId: string | null;
  providerPublicationUrl: string | null;
  partialSuccess?: boolean;
  executionPlan?: PublishExecutionStep[];
  rateLimitInfo?: ProviderRateLimitState | null;
  error?: {
    code: string;
    message: string;
    category: ErrorCategory;
    rawError?: unknown;
  };
}

export interface PublishStatusInput {
  account: PublishAccountContext;
  credentials: RawCredentials;
  providerPublicationId: string;
}

export interface PublishStatusResult {
  status: 'published' | 'processing' | 'failed' | 'not_found';
  url?: string;
  error?: string;
}

export interface ReconciliationInput {
  account: PublishAccountContext;
  credentials: RawCredentials;
  idempotencyKey: string;
  providerPublicationId?: string;
  textSnippet?: string;
  publishedAround?: Date;
}

export interface ReconciliationResult {
  reconciled: boolean;
  status: 'published' | 'not_published' | 'unresolved';
  providerPublicationId?: string;
  providerPublicationUrl?: string;
  confidence: 'high' | 'medium' | 'low';
}

export interface SendReplyInput {
  credentials: RawCredentials;
  account: PublishAccountContext;
  providerConversationId: string;
  customerId?: string;
  text: string;
  metadata?: Record<string, unknown>;
  /** Tappable answers shown under the message. Networks without them ignore this. */
  quickReplies?: string[];
}

export interface SendReplyResult {
  providerMessageId: string;
}

export interface FetchPostInsightsInput {
  account: PublishAccountContext;
  credentials: RawCredentials;
  providerPublicationId: string;
}

export interface PostInsights {
  provider: string;
  providerPublicationId: string;
  fetchedAt: string;
  impressions?: number;
  reach?: number;
  engagements?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  clicks?: number;
  videoViews?: number;
  saves?: number;
  age?: Array<{ label: string; value: number }>;
  gender?: Array<{ name: string; value: number }>;
  location?: Array<{ label: string; value: number }>;
  raw: Record<string, number>;
}

export interface ListRecentCommentsInput {
  account: PublishAccountContext;
  credentials: RawCredentials;
}

export interface ProviderInboxComment {
  provider: string;
  providerAccountId: string;
  providerConversationId: string;
  providerMessageId: string;
  customer: {
    id: string;
    name: string;
    handle: string;
  };
  text: string;
  sentAt: Date;
  metadata?: Record<string, unknown>;
}
