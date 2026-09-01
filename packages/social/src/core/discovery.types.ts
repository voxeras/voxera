import type { DiscoveredSocialAccount } from './account.types';
import type { RawCredentials } from './credential.types';

export interface DiscoverAccountsParams {
  credentials: RawCredentials;
  requestedScopes?: string[];
  userId?: string;
  organizationId?: string;
}

export interface DiscoveryResult {
  accounts: DiscoveredSocialAccount[];
  primaryCredentials: RawCredentials;
  accountCredentialsMap?: Record<string, RawCredentials>; // For platforms where each account has dedicated tokens (e.g. Meta Page Tokens)
}
