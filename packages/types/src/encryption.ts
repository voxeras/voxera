/**
 * EncryptedField value object.
 * Stored in MongoDB wherever sensitive credentials exist.
 * Supports key rotation via the keyVersion field.
 */
export interface EncryptedField {
  /** Base64-encoded encrypted data */
  ciphertext: string;
  /** Base64-encoded initialization vector (unique per encryption) */
  iv: string;
  /** Base64-encoded GCM authentication tag */
  authTag: string;
  /** Encryption algorithm identifier (e.g., 'aes-256-gcm') */
  algorithm: string;
  /** Identifies which encryption key version was used */
  keyVersion: number;
}
