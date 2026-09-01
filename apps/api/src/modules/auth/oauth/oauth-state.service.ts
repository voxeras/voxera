import { createHmac, randomBytes } from 'crypto';
import { config } from '../../../config/index';
import { UnauthorizedError } from '../../../common/errors/unauthorized-error';

export interface OAuthStatePayload {
  nonce: string;
  returnUrl?: string;
  timestamp: number;
}

export class OAuthStateService {
  private readonly STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

  generateState(returnUrl?: string): string {
    const payload: OAuthStatePayload = {
      nonce: randomBytes(16).toString('hex'),
      returnUrl,
      timestamp: Date.now(),
    };

    const json = JSON.stringify(payload);
    const base64Payload = Buffer.from(json).toString('base64url');
    const signature = createHmac('sha256', config.jwtSecret).update(base64Payload).digest('base64url');

    return `${base64Payload}.${signature}`;
  }

  verifyState(state: string): OAuthStatePayload {
    if (!state || !state.includes('.')) {
      throw new UnauthorizedError('Invalid OAuth state parameter');
    }

    const [base64Payload, signature] = state.split('.');
    const expectedSignature = createHmac('sha256', config.jwtSecret)
      .update(base64Payload)
      .digest('base64url');

    if (signature !== expectedSignature) {
      throw new UnauthorizedError('OAuth state signature verification failed (CSRF attempt detected)');
    }

    try {
      const json = Buffer.from(base64Payload, 'base64url').toString('utf8');
      const payload = JSON.parse(json) as OAuthStatePayload;

      if (Date.now() - payload.timestamp > this.STATE_TTL_MS) {
        throw new UnauthorizedError('OAuth state has expired. Please try again.');
      }

      return payload;
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new UnauthorizedError('Malformed OAuth state parameter');
    }
  }
}

export const oAuthStateService = new OAuthStateService();
