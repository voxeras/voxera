import { createEncryptionService, type EncryptionService } from '@voxera/utils';
import { config } from '../../config/index';

const KNOWN_WEAK_KEYS = new Set([
  '0'.repeat(64),
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
]);

export function initializeEncryptionService(): EncryptionService {
  if (!config.encryptionKeys) {
    throw new Error('ENCRYPTION_KEYS is required');
  }

  let keys: Record<string, string>;
  try {
    keys = JSON.parse(config.encryptionKeys);
  } catch {
    throw new Error('ENCRYPTION_KEYS must be valid JSON mapping versions to 64-char hex keys');
  }

  if (config.nodeEnv === 'production') {
    for (const value of Object.values(keys)) {
      if (KNOWN_WEAK_KEYS.has(value)) {
        throw new Error('ENCRYPTION_KEYS contains a known insecure development key');
      }
    }
  }

  const activeKeyVersion = parseInt(config.encryptionActiveKeyVersion || '1', 10) || 1;

  return createEncryptionService({
    keys,
    activeKeyVersion,
  });
}

export const encryptionService = initializeEncryptionService();
