import { PROVIDER_CAPABILITIES } from '@voxera/constants';

export const PROVIDER_COLORS: Record<string, string> = {
  facebook: '#1877F2',
  instagram: '#E4405F',
  youtube: '#FF0000',
  linkedin: '#0A66C2',
  twitter: '#111111',
  x: '#111111',
  tiktok: '#111111',
  threads: '#111111',
  pinterest: '#BD081C',
  meta: '#0668E1',
};

export function normalizeProvider(provider: string) {
  return provider === 'twitter' ? 'x' : provider;
}

export function providerLabel(provider: string) {
  const map: Record<string, string> = {
    facebook: 'Facebook',
    instagram: 'Instagram',
    youtube: 'YouTube',
    linkedin: 'LinkedIn',
    twitter: 'X',
    x: 'X',
    tiktok: 'TikTok',
    threads: 'Threads',
    pinterest: 'Pinterest',
    meta: 'Meta',
  };
  return map[provider] || provider;
}

export function providerCharLimit(provider: string) {
  const key = (provider === 'twitter' ? 'x' : provider) as keyof typeof PROVIDER_CAPABILITIES;
  return PROVIDER_CAPABILITIES[key]?.maxTextLength ?? 2200;
}

export function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'V';
}
