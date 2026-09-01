import type { OAuthUserProfile } from '@voxera/types';

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  expiresIn?: number;
}

export interface OAuthProvider {
  readonly name: string;
  getAuthorizationUrl(state: string, redirectUri: string): string;
  exchangeCode(code: string, redirectUri: string): Promise<OAuthTokens>;
  getUserProfile(tokens: OAuthTokens): Promise<OAuthUserProfile>;
}
