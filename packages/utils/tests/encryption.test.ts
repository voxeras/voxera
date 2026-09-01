import { randomBytes } from 'crypto';
import { createEncryptionService } from '../src/encryption';

describe('EncryptionService (AES-256-GCM)', () => {
  const key1 = randomBytes(32).toString('hex');
  const key2 = randomBytes(32).toString('hex');

  const config = {
    keys: {
      '1': key1,
      '2': key2,
    },
    activeKeyVersion: 1,
  };

  const service = createEncryptionService(config);

  it('should encrypt and decrypt plaintext accurately', () => {
    const plaintext = 'super-secret-oauth-token-12345';
    const encrypted = service.encrypt(plaintext);

    expect(encrypted.ciphertext).toBeDefined();
    expect(encrypted.iv).toBeDefined();
    expect(encrypted.authTag).toBeDefined();
    expect(encrypted.algorithm).toBe('aes-256-gcm');
    expect(encrypted.keyVersion).toBe(1);

    const decrypted = service.decrypt(encrypted);
    expect(decrypted).toBe(plaintext);
  });

  it('should generate unique IV for each encryption of the same plaintext', () => {
    const plaintext = 'identical-secret';
    const enc1 = service.encrypt(plaintext);
    const enc2 = service.encrypt(plaintext);

    expect(enc1.iv).not.toBe(enc2.iv);
    expect(enc1.ciphertext).not.toBe(enc2.ciphertext);
    expect(service.decrypt(enc1)).toBe(plaintext);
    expect(service.decrypt(enc2)).toBe(plaintext);
  });

  it('should fail decryption if auth tag is tampered', () => {
    const plaintext = 'sensitive-data';
    const encrypted = service.encrypt(plaintext);

    const tampered = {
      ...encrypted,
      authTag: randomBytes(16).toString('base64'),
    };

    expect(() => service.decrypt(tampered)).toThrow();
  });

  it('should support key rotation with reEncrypt', () => {
    const plaintext = 'token-to-rotate';
    const encryptedV1 = service.encrypt(plaintext);
    expect(encryptedV1.keyVersion).toBe(1);

    // Create service with activeKeyVersion = 2
    const rotatedService = createEncryptionService({
      keys: {
        '1': key1,
        '2': key2,
      },
      activeKeyVersion: 2,
    });

    // Old token should still be decryptable
    expect(rotatedService.decrypt(encryptedV1)).toBe(plaintext);

    // Re-encrypt should upgrade to keyVersion 2
    const encryptedV2 = rotatedService.reEncrypt(encryptedV1);
    expect(encryptedV2.keyVersion).toBe(2);
    expect(rotatedService.decrypt(encryptedV2)).toBe(plaintext);
  });
});
