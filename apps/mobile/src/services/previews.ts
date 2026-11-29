import { getLocale, t } from '../i18n';
/**
 * How each network shows a post: its length limit, and where the feed cuts the text with
 * "…more". Limits match the API's provider capabilities; cut-offs are what each app shows
 * in the feed on a phone.
 */
export interface NetworkRule {
  label: string;
  maxLength: number;
  /** Characters visible before "…more" in the feed, when the network folds long text. */
  foldAt: number | null;
  maxImages: number;
  video: boolean;
}

export const NETWORK_RULES: Record<string, NetworkRule> = {
  x: { label: 'X', maxLength: 280, foldAt: null, maxImages: 4, video: true },
  instagram: { label: 'Instagram', maxLength: 2200, foldAt: 125, maxImages: 10, video: true },
  facebook: { label: 'Facebook', maxLength: 63206, foldAt: 477, maxImages: 10, video: true },
  linkedin: { label: 'LinkedIn', maxLength: 3000, foldAt: 210, maxImages: 9, video: true },
  tiktok: { label: 'TikTok', maxLength: 2200, foldAt: 100, maxImages: 35, video: true },
  threads: { label: 'Threads', maxLength: 500, foldAt: null, maxImages: 10, video: true },
  bluesky: { label: 'Bluesky', maxLength: 300, foldAt: null, maxImages: 4, video: true },
  mastodon: { label: 'Mastodon', maxLength: 500, foldAt: null, maxImages: 4, video: true },
  youtube: { label: 'YouTube', maxLength: 5000, foldAt: 100, maxImages: 0, video: true },
  pinterest: { label: 'Pinterest', maxLength: 500, foldAt: 50, maxImages: 1, video: true },
  reddit: { label: 'Reddit', maxLength: 40000, foldAt: null, maxImages: 20, video: true },
  google_business: { label: 'Google Business', maxLength: 1500, foldAt: 250, maxImages: 1, video: false },
  telegram: { label: 'Telegram', maxLength: 4096, foldAt: null, maxImages: 10, video: true },
};

const FALLBACK: NetworkRule = { label: 'Post', maxLength: 2200, foldAt: null, maxImages: 10, video: true };

/** Counts characters the way people see them: an emoji counts once, not twice. */
export function visibleLength(text: string) {
  return Array.from(text).length;
}

function cut(text: string, n: number) {
  return Array.from(text).slice(0, n).join('').replace(/\s+\S*$/, '').trimEnd();
}

export interface Preview {
  provider: string;
  label: string;
  /** Text shown in the feed before "…more" (the whole text when nothing is folded). */
  visible: string;
  folded: boolean;
  length: number;
  maxLength: number;
  overBy: number;
  warnings: string[];
}

export function previewFor(provider: string, text: string, media: { images: number; videos: number } = { images: 0, videos: 0 }): Preview {
  const rule = NETWORK_RULES[provider] || FALLBACK;
  const length = visibleLength(text);
  const folded = rule.foldAt !== null && length > rule.foldAt;
  const warnings: string[] = [];
  const overBy = Math.max(0, length - rule.maxLength);
  if (overBy) warnings.push(t('preview.tooLong', { network: rule.label, max: rule.maxLength.toLocaleString(getLocale()), over: overBy }));
  if (media.images > rule.maxImages) warnings.push(rule.maxImages ? t('preview.maxImages', { network: rule.label, max: rule.maxImages }) : t('preview.videoOnly', { network: rule.label }));
  if (media.videos && !rule.video) warnings.push(t('preview.noVideo', { network: rule.label }));
  if (provider === 'youtube' && !media.videos) warnings.push(t('preview.youtubeVideo'));
  if ((provider === 'instagram' || provider === 'tiktok' || provider === 'pinterest') && !media.images && !media.videos) warnings.push(t('preview.needMedia', { network: rule.label }));
  return { provider, label: rule.label, visible: folded ? cut(text, rule.foldAt!) : text, folded, length, maxLength: rule.maxLength, overBy, warnings };
}
