import type { SocialProvider } from './provider.types';

export interface WebhookVerificationParams {
  headers: Record<string, string | string[] | undefined>;
  rawBody: string | Buffer;
  query: Record<string, string | string[] | undefined>;
}

export interface WebhookVerificationResult {
  isValid: boolean;
  challengeResponse?: string | number;
  error?: string;
}

export interface NormalizedWebhookEvent {
  provider: SocialProvider;
  providerEventId: string;
  providerAccountId?: string;
  eventType: string;
  timestamp: Date;
  payload: Record<string, unknown>;
  rawEvent?: unknown;
}
