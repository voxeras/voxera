import crypto from 'crypto';

export interface MetaSignedRequest {
  user_id?: string;
  algorithm?: string;
  issued_at?: number;
  [key: string]: unknown;
}

function base64UrlDecode(input: string): Buffer {
  return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

/**
 * Verifies and decodes a Meta `signed_request` ("<sig>.<payload>", HMAC-SHA256
 * with the app secret). Tries each configured app secret, since Facebook Login
 * and Instagram Login can be separate Meta apps. Returns null if none match.
 */
export function parseSignedRequest(signedRequest: string, appSecrets: string[]): MetaSignedRequest | null {
  const [encodedSig, payload] = String(signedRequest || '').split('.', 2);
  if (!encodedSig || !payload) return null;

  let data: MetaSignedRequest;
  try {
    data = JSON.parse(base64UrlDecode(payload).toString('utf8'));
  } catch {
    return null;
  }
  if (String(data.algorithm || '').toUpperCase() !== 'HMAC-SHA256') return null;

  const signature = base64UrlDecode(encodedSig);
  const valid = appSecrets.filter(Boolean).some((secret) => {
    const expected = crypto.createHmac('sha256', secret).update(payload).digest();
    return expected.length === signature.length && crypto.timingSafeEqual(expected, signature);
  });
  return valid ? data : null;
}

/** Builds a signed_request the way Meta does. Used by tests and the reviewer test script. */
export function buildSignedRequest(data: MetaSignedRequest, appSecret: string): string {
  const payload = Buffer.from(JSON.stringify({ algorithm: 'HMAC-SHA256', ...data })).toString('base64url');
  const sig = crypto.createHmac('sha256', appSecret).update(payload).digest('base64url');
  return `${sig}.${payload}`;
}
