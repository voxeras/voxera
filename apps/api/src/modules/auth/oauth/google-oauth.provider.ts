import { OAuthProvider, OAuthTokens } from './oauth.provider';
import type { OAuthUserProfile } from '@voxera/types';
import { UnauthorizedError } from '../../../common/errors/unauthorized-error';

export class GoogleOAuthProvider implements OAuthProvider {
  readonly name = 'google';
  private readonly clientId: string;
  private readonly clientSecret: string;

  constructor(clientId?: string, clientSecret?: string) {
    this.clientId = clientId || process.env.GOOGLE_CLIENT_ID || '';
    this.clientSecret = clientSecret || process.env.GOOGLE_CLIENT_SECRET || '';
  }

  getAuthorizationUrl(state: string, redirectUri: string): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      access_type: 'offline',
      prompt: 'select_account',
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async exchangeCode(code: string, redirectUri: string): Promise<OAuthTokens> {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: this.clientId,
        client_secret: this.clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!response.ok) {
      throw new UnauthorizedError('Failed to exchange authorization code with Google');
    }

    const data = (await response.json()) as any;
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      idToken: data.id_token,
      expiresIn: data.expires_in,
    };
  }

  async getUserProfile(tokens: OAuthTokens): Promise<OAuthUserProfile> {
    const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    });

    if (!response.ok) {
      throw new UnauthorizedError('Failed to fetch user profile from Google');
    }

    const profile = (await response.json()) as any;

    return {
      provider: 'google',
      providerAccountId: profile.sub,
      email: profile.email,
      emailVerified: profile.email_verified === true || profile.email_verified === 'true',
      firstName: profile.given_name || profile.name?.split(' ')[0] || 'User',
      lastName: profile.family_name || profile.name?.split(' ').slice(1).join(' ') || '',
      avatar: profile.picture || null,
      rawProfile: profile,
    };
  }
}

export const googleOAuthProvider = new GoogleOAuthProvider();
