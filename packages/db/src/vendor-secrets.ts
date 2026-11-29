import crypto from 'crypto';

/**
 * Vendor keys entered in the admin console are encrypted with VENDOR_SECRETS_KEY (32 bytes,
 * hex or base64), shared by the API, admin API and worker. AES-256-GCM.
 */
const DEV_KEY = crypto.createHash('sha256').update('voxera-dev-vendor-secrets').digest();

export function vendorSecretsKey(env: NodeJS.ProcessEnv = process.env): Buffer {
  const raw = env.VENDOR_SECRETS_KEY;
  if (raw) {
    const key = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
    if (key.length !== 32) throw new Error('VENDOR_SECRETS_KEY must be 32 bytes (64 hex characters)');
    return key;
  }
  if (env.NODE_ENV === 'production') throw new Error('VENDOR_SECRETS_KEY is required in production');
  return DEV_KEY;
}

export function encryptVendorKeys(keys: Record<string, string>, key = vendorSecretsKey()): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(keys), 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), data.toString('base64')].join('.');
}

export function decryptVendorKeys(payload: string | null | undefined, key = vendorSecretsKey()): Record<string, string> {
  if (!payload) return {};
  const [version, iv, tag, data] = payload.split('.');
  if (version !== 'v1' || !iv || !tag || !data) throw new Error('Unknown vendor key format');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8'));
}
