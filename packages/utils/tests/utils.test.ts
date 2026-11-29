import { hashToken, compareHash, generateSecureToken } from '../src/crypto';
import { generateSlug, generateUniqueSlug } from '../src/slug';
import { generateId, generateUUID, isValidObjectId } from '../src/id';
import { encodeCursor, decodeCursor } from '../src/pagination';

describe('Crypto & Token Utilities', () => {
  it('should hash tokens deterministically and verify them', () => {
    const rawToken = 'sample-verification-token-xyz';
    const hash1 = hashToken(rawToken);
    const hash2 = hashToken(rawToken);

    expect(hash1).toBe(hash2);
    expect(compareHash(rawToken, hash1)).toBe(true);
    expect(compareHash('wrong-token', hash1)).toBe(false);
  });

  it('should generate secure random tokens', () => {
    const token1 = generateSecureToken(32);
    const token2 = generateSecureToken(32);
    expect(token1).toHaveLength(64); // 32 bytes hex
    expect(token1).not.toBe(token2);
  });
});

describe('Slug & ID Utilities', () => {
  it('should generate URL-safe slugs', () => {
    expect(generateSlug('My Organization 2026!')).toBe('my-organization-2026');
    const uniqueSlug = generateUniqueSlug('Acme Corp');
    expect(uniqueSlug).toMatch(/^acme-corp-[a-z0-9]+$/);
  });

  it('should generate valid IDs and validate ObjectIds', () => {
    expect(generateId()).toHaveLength(21);
    expect(generateUUID()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    expect(isValidObjectId('507f1f77bcf86cd799439011')).toBe(true);
    expect(isValidObjectId('invalid-id')).toBe(false);
  });
});

describe('Pagination Utilities', () => {
  it('should encode and decode cursor objects', () => {
    const cursorData = { _id: '507f1f77bcf86cd799439011', createdAt: '2026-08-28T00:00:00.000Z' };
    const encoded = encodeCursor(cursorData);
    expect(typeof encoded).toBe('string');

    const decoded = decodeCursor(encoded);
    expect(decoded).toEqual(cursorData);
  });
});
