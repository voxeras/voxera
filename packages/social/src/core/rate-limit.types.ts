import type { SocialProvider } from './provider.types';

export interface ProviderRateLimitState {
  provider: SocialProvider;
  resource: string;
  limit: number;
  remaining: number;
  resetAt: Date;
  retryAfterSeconds?: number;
  isThrottled: boolean;
}
