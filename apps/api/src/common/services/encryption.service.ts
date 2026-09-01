import {
  createEncryptionService,
  type EncryptionService,
} from '@voxera/utils';
import { config } from '../../config/index';

export function initializeEncryptionService(): EncryptionService {
  let keys: Record<string, string> = {
    '1': '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  };

  if (config.encryptionKeys) {
    try {
      keys = JSON.parse(config.encryptionKeys);
    } catch {
      // Fallback
    }
  }

  const activeKeyVersion = parseInt(config.encryptionActiveKeyVersion || '1', 10) || 1;

  return createEncryptionService({
    keys,
    activeKeyVersion,
  });
}

export const encryptionService = initializeEncryptionService();
