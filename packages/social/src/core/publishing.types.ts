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
