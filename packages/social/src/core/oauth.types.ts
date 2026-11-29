import type { SocialProvider } from './provider.types';

export interface OAuthAuthorizationParams {
  state: string;
  scopes?: string[];
  redirectUri?: string;
  codeChallenge?: string;
  codeChallengeMethod?: 'S256' | 'plain';
  prompt?: string;
  oauthContext?: Record<string, string>;
}

export interface OAuthCallbackParams {
  code: string;
  state: string;
  codeVerifier?: string;
  redirectUri?: string;
  oauthContext?: Record<string, string>;
}

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string | null;
  expiresIn?: number;
  tokenType?: string;
  scope?: string;
  idToken?: string;
  rawResponse?: Record<string, unknown>;
}

export interface OAuthStatePayload {
  userId: string;
  organizationId: string;
  intendedWorkspaceIds?: string[];
  provider: SocialProvider;
  nonce: string;
  issuedAt: number;
  expiresAt: number;
  codeVerifier?: string;
  oauthContext?: Record<string, string>;
}
