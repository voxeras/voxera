import crypto from 'crypto';
import { MobileAuthHandoffModel } from '@voxera/db/models/mobile-auth-handoff.model';
import { encryptionService } from '../../common/services/encryption.service';
import { BadRequestError } from '../../common/errors';

export const HANDOFF_TTL_MS = 10 * 60_000;
const ID_PATTERN = /^[A-Za-z0-9_-]{20,64}$/;

const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

export function isHandoffId(value: unknown): value is string {
  return typeof value === 'string' && ID_PATTERN.test(value);
}

/** Starts a handoff. The secret is returned once, to the app, and only its hash is stored. */
export async function startHandoff() {
  const handoffId = crypto.randomBytes(18).toString('base64url');
  const secret = crypto.randomBytes(32).toString('base64url');
  await MobileAuthHandoffModel.create({ handoffId, secretHash: sha256(secret), expiresAt: new Date(Date.now() + HANDOFF_TTL_MS) });
  return { handoffId, secret };
}

/** Called by the SSO callback: attaches the new session's tokens to a still-pending handoff. */
export async function completeHandoff(handoffId: string, tokens: { accessToken: string; refreshToken: string }) {
  if (!isHandoffId(handoffId)) return false;
  const updated = await MobileAuthHandoffModel.findOneAndUpdate(
    { handoffId, status: 'pending', expiresAt: { $gt: new Date() } },
    { status: 'ready', encryptedTokens: JSON.stringify(encryptionService.encrypt(JSON.stringify(tokens))) }
  );
  return Boolean(updated);
}

/** The app trades handoffId + secret for tokens. Works once; the tokens are deleted as they're handed over. */
export async function exchangeHandoff(handoffId: string, secret: string) {
  if (!isHandoffId(handoffId) || typeof secret !== 'string' || secret.length < 20) {
    throw new BadRequestError('This sign-in link is invalid. Start SSO again from the app.');
  }
  const doc = await MobileAuthHandoffModel.findOneAndUpdate(
    { handoffId, secretHash: sha256(secret), status: 'ready', expiresAt: { $gt: new Date() } },
    { status: 'used', encryptedTokens: null },
    { returnDocument: 'before' }
  );
  if (!doc?.encryptedTokens) throw new BadRequestError('This sign-in has expired or was already used. Start SSO again from the app.');
  return JSON.parse(encryptionService.decrypt(JSON.parse(doc.encryptedTokens))) as { accessToken: string; refreshToken: string };
}
