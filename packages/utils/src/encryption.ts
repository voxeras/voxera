import { randomBytes, createCipheriv, createDecipheriv, type CipherGCMTypes } from 'crypto';
import type { EncryptedField } from '@voxera/types';

export interface EncryptionConfig {
  keys: Record<string, string>; // Version to hex-encoded key map
  activeKeyVersion: number;
}

export interface EncryptionService {
  encrypt(plaintext: string): EncryptedField;
  decrypt(field: EncryptedField): string;
  reEncrypt(field: EncryptedField): EncryptedField;
  currentKeyVersion(): number;
}

export class AesGcmEncryptionService implements EncryptionService {
  private config: EncryptionConfig;
  private readonly ALGORITHM = 'aes-256-gcm';

  constructor(config: EncryptionConfig) {
    this.config = config;
  }

  currentKeyVersion(): number {
    return this.config.activeKeyVersion;
  }

  encrypt(plaintext: string): EncryptedField {
    const keyVersion = this.config.activeKeyVersion;
    const keyHex = this.config.keys[keyVersion.toString()];
    if (!keyHex) {
      throw new Error(`Encryption key for version ${keyVersion} not found`);
    }

    const key = Buffer.from(keyHex, 'hex');
    const iv = randomBytes(12);
    const cipher = createCipheriv(this.ALGORITHM, key, iv);

    let ciphertext = cipher.update(plaintext, 'utf8', 'base64');
    ciphertext += cipher.final('base64');
    const authTag = cipher.getAuthTag().toString('base64');

    return {
      ciphertext,
      iv: iv.toString('base64'),
      authTag,
      algorithm: this.ALGORITHM,
      keyVersion,
    };
  }

  decrypt(field: EncryptedField): string {
    const keyHex = this.config.keys[field.keyVersion.toString()];
    if (!keyHex) {
      throw new Error(`Encryption key for version ${field.keyVersion} not found`);
    }

    const key = Buffer.from(keyHex, 'hex');
    const iv = Buffer.from(field.iv, 'base64');
    const authTag = Buffer.from(field.authTag, 'base64');
    
    const decipher = createDecipheriv(field.algorithm as CipherGCMTypes, key, iv);
    decipher.setAuthTag(authTag);

    let plaintext = decipher.update(field.ciphertext, 'base64', 'utf8');
    plaintext += decipher.final('utf8');

    return plaintext;
  }

  reEncrypt(field: EncryptedField): EncryptedField {
    if (field.keyVersion === this.config.activeKeyVersion) {
      return field;
    }
    const plaintext = this.decrypt(field);
    return this.encrypt(plaintext);
  }
}

export function createEncryptionService(config: EncryptionConfig): EncryptionService {
  return new AesGcmEncryptionService(config);
}
