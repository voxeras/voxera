import slugify from 'slugify';
import { randomBytes } from 'crypto';

export function generateSlug(text: string): string {
  return slugify(text, {
    lower: true,
    strict: true,
    trim: true,
  });
}

export function generateUniqueSlug(text: string): string {
  const baseSlug = generateSlug(text);
  const suffix = randomBytes(3).toString('hex'); // 6 alphanumeric hex characters
  return `${baseSlug}-${suffix}`;
}
