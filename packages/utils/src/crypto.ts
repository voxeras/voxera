import { createHash, randomBytes } from 'crypto';

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function compareHash(token: string, hash: string): boolean {
  const computedHash = hashToken(token);
  return computedHash === hash;
}

export function generateSecureToken(length: number = 32): string {
  return randomBytes(length).toString('hex');
}
