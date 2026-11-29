import type { MessageKey } from './i18n';

export interface StudioAction {
  label: MessageKey;
  path: string;
  body?: Record<string, unknown>;
}

export interface StudioDef {
  id: string;
  label: string;
  listPath: string;
  youtube?: boolean;
  reviews?: boolean;
  templates?: boolean;
  boards?: boolean;
  actions?: (item: any, capabilities: any) => StudioAction[];
}

function encoded(id: string): string {
  return encodeURIComponent(id);
}

export const STUDIOS: StudioDef[] = [
  { id: 'facebook', label: 'Facebook', listPath: 'posts' },
  { id: 'instagram', label: 'Instagram', listPath: 'media' },
  { id: 'threads', label: 'Threads', listPath: 'posts' },
  {
    id: 'youtube',
    label: 'YouTube',
    listPath: 'videos',
    youtube: true,
  },
  { id: 'linkedin', label: 'LinkedIn', listPath: 'posts' },
  { id: 'x', label: 'X', listPath: 'posts' },
  { id: 'tiktok', label: 'TikTok', listPath: 'videos' },
  { id: 'pinterest', label: 'Pinterest', listPath: 'pins', boards: true },
  {
    id: 'bluesky',
    label: 'Bluesky',
    listPath: 'posts',
    actions: (item) => [
      { label: 'studio.action.like', path: 'react', body: { action: 'like', uri: item.uri, cid: item.cid } },
      { label: 'studio.action.repost', path: 'react', body: { action: 'repost', uri: item.uri, cid: item.cid } },
    ],
  },
  {
    id: 'reddit',
    label: 'Reddit',
    listPath: 'posts',
    actions: (item, capabilities) => {
      const moderated: string[] = capabilities?.moderated || [];
      const canModerate = moderated.includes(String(item.subreddit || '').toLowerCase());
      const actions: StudioAction[] = [
        { label: 'studio.action.upvote', path: `posts/${encoded(item.id)}/vote`, body: { dir: 1 } },
        { label: 'studio.action.downvote', path: `posts/${encoded(item.id)}/vote`, body: { dir: -1 } },
      ];
      if (canModerate) {
        actions.push(
          { label: 'studio.action.approve', path: 'moderate', body: { action: 'approve', id: item.id } },
          { label: 'studio.action.remove', path: 'moderate', body: { action: 'remove', id: item.id } },
          { label: 'studio.action.distinguish', path: 'moderate', body: { action: 'distinguish', id: item.id } },
          { label: 'studio.action.sticky', path: 'moderate', body: { action: 'sticky', id: item.id } },
          { label: 'studio.action.lock', path: 'moderate', body: { action: 'lock', id: item.id } }
        );
      }
      return actions;
    },
  },
  { id: 'google_business', label: 'Google Business', listPath: 'posts', reviews: true },
  {
    id: 'mastodon',
    label: 'Mastodon',
    listPath: 'posts',
    actions: (item) => [
      { label: 'studio.action.boost', path: `posts/${encoded(item.id)}/interact`, body: { action: 'reblog' } },
      { label: 'studio.action.favourite', path: `posts/${encoded(item.id)}/interact`, body: { action: 'favourite' } },
      { label: 'studio.action.bookmark', path: `posts/${encoded(item.id)}/interact`, body: { action: 'bookmark' } },
    ],
  },
  { id: 'whatsapp', label: 'WhatsApp', listPath: 'conversations', templates: true },
  {
    id: 'telegram',
    label: 'Telegram',
    listPath: 'posts',
    actions: (item) => [{ label: 'studio.action.pin', path: `posts/${encoded(item.id)}/pin`, body: {} }],
  },
];

export const YOUTUBE_SECTIONS = [
  { id: 'analytics', label: 'studio.section.analytics' as MessageKey },
  { id: 'comments', label: 'studio.section.comments' as MessageKey },
  { id: 'playlists', label: 'studio.section.playlists' as MessageKey },
  { id: 'captions', label: 'studio.section.captions' as MessageKey },
  { id: 'broadcasts', label: 'studio.section.live' as MessageKey },
];
