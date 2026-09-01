import jwt from 'jsonwebtoken';
import { randomBytes, createHash } from 'crypto';
import { config } from '../../config/index';
import type { JwtAccessTokenPayload } from '@voxera/types';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';

export interface ITokenService {
  generateAccessToken(payload: { userId: string; email: string; sessionId: string }): string;
  verifyAccessToken(token: string): JwtAccessTokenPayload;
  generateOpaqueRefreshToken(): string;
  hashToken(token: string): string;
  generateSecureToken(bytes?: number): string;
}

export class TokenService implements ITokenService {
  /**
   * Generates a short-lived signed JWT access token.
   */
  generateAccessToken(payload: { userId: string; email: string; sessionId: string }): string {
    const tokenPayload = {
      sub: payload.userId,
      email: payload.email,
      sessionId: payload.sessionId,
      type: 'access',
    };

    return jwt.sign(tokenPayload, config.jwtSecret, {
      expiresIn: config.jwtAccessTokenExpiry as any,
    });
  }

  /**
   * Verifies and decodes a JWT access token.
   */
  verifyAccessToken(token: string): JwtAccessTokenPayload {
    try {
      const decoded = jwt.verify(token, config.jwtSecret) as JwtAccessTokenPayload;
      if (decoded.type !== 'access') {
        throw new UnauthorizedError('Invalid token type');
      }
      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedError('Access token has expired');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new UnauthorizedError('Invalid access token');
      }
      throw error;
    }
  }

  /**
   * Generates a high-entropy opaque refresh token.
   */
  generateOpaqueRefreshToken(): string {
    return randomBytes(48).toString('hex');
  }

  /**
   * Deterministically hashes a token using SHA-256 for safe database storage.
   */
  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  /**
   * Generates a cryptographically random token string for email verification and password resets.
   */
  generateSecureToken(bytes: number = 32): string {
    return randomBytes(bytes).toString('hex');
  }
}

export const tokenService = new TokenService();
