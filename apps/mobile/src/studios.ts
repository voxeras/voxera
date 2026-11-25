export interface StudioAction {
  label: string;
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
      { label: 'Like', path: 'react', body: { action: 'like', uri: item.uri, cid: item.cid } },
      { label: 'Repost', path: 'react', body: { action: 'repost', uri: item.uri, cid: item.cid } },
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
        { label: 'Upvote', path: `posts/${encoded(item.id)}/vote`, body: { dir: 1 } },
        { label: 'Downvote', path: `posts/${encoded(item.id)}/vote`, body: { dir: -1 } },
      ];
      if (canModerate) {
        actions.push(
          { label: 'Approve', path: 'moderate', body: { action: 'approve', id: item.id } },
          { label: 'Remove', path: 'moderate', body: { action: 'remove', id: item.id } },
          { label: 'Distinguish', path: 'moderate', body: { action: 'distinguish', id: item.id } },
          { label: 'Sticky', path: 'moderate', body: { action: 'sticky', id: item.id } },
          { label: 'Lock', path: 'moderate', body: { action: 'lock', id: item.id } }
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
      { label: 'Boost', path: `posts/${encoded(item.id)}/interact`, body: { action: 'reblog' } },
      { label: 'Favourite', path: `posts/${encoded(item.id)}/interact`, body: { action: 'favourite' } },
      { label: 'Bookmark', path: `posts/${encoded(item.id)}/interact`, body: { action: 'bookmark' } },
    ],
  },
  { id: 'whatsapp', label: 'WhatsApp', listPath: 'conversations', templates: true },
  {
    id: 'telegram',
    label: 'Telegram',
    listPath: 'posts',
    actions: (item) => [{ label: 'Pin', path: `posts/${encoded(item.id)}/pin`, body: {} }],
  },
];

export const YOUTUBE_SECTIONS = [
  { id: 'analytics', label: 'Analytics' },
  { id: 'comments', label: 'Comments' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'captions', label: 'Captions' },
  { id: 'broadcasts', label: 'Live' },
];
