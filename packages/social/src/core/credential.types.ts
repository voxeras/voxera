import type { SocialProvider } from './provider.types';
import type { EncryptedField } from '@voxera/types';

export type CredentialType =
  | 'access_token'
  | 'refresh_token'
  | 'page_access_token'
  | 'channel_token'
  | 'user_token';

export type CredentialStatus = 'active' | 'expired' | 'invalid' | 'refreshing' | 'revoked';

export interface RawCredentials {
  accessToken: string;
  refreshToken?: string | null;
  expiresAt?: Date | null;
  refreshAfter?: Date | null;
  scopes?: string[];
  tokenMetadata?: Record<string, unknown>;
  credentialType?: CredentialType;
}

export interface SocialProviderCredential {
  id: string;
  organizationId: string;
  socialProviderAccountId: string;
  provider: SocialProvider;
  credentialType: CredentialType;
  encryptedValue: EncryptedField;
  encryptionKeyVersion: number;
  expiresAt: Date | null;
  refreshAfter: Date | null;
  scopes: string[];
  tokenMetadata: Record<string, unknown>;
  status: CredentialStatus;
  lastRefreshedAt: Date | null;
  lastValidatedAt: Date | null;
  refreshFailureCount: number;
  createdAt: Date;
  updatedAt: Date;
}
