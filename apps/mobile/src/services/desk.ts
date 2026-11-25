import { getApiClient } from './api';

export function rows(data: unknown): any[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    for (const key of ['items', 'rows', 'results', 'accounts', 'providers', 'boards', 'conversations', 'pins', 'videos', 'comments', 'playlists', 'broadcasts', 'members', 'streams', 'mentions', 'templates']) {
      if (Array.isArray(record[key])) return record[key] as any[];
    }
  }
  return [];
}

export function textOf(item: any): string {
  if (!item) return '';
  if (typeof item === 'string') return item;
  return (
    item.content?.text ||
    item.text ||
    item.title ||
    item.name ||
    item.snippet ||
    item.message ||
    item.lastMessageText ||
    item.lastMessage ||
    item.displayName ||
    item.username ||
    ''
  );
}

export function idOf(item: any): string {
  return String(item?._id || item?.id || '');
}

function query(path: string, params?: Record<string, string | number | undefined | null>): string {
  if (!params) return path;
  const search = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  return search ? `${path}?${search}` : path;
}

export const desk = {
  get<T = any>(path: string, params?: Record<string, string | number | undefined | null>): Promise<T> {
    return getApiClient().request<T>(query(path, params));
  },
  post<T = any>(path: string, body?: unknown): Promise<T> {
    return getApiClient().request<T>(path, {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  },
  patch<T = any>(path: string, body?: unknown): Promise<T> {
    return getApiClient().request<T>(path, {
      method: 'PATCH',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  },
  remove<T = any>(path: string): Promise<T> {
    return getApiClient().request<T>(path, { method: 'DELETE' });
  },
};

export const REPLY_BLOCKED = new Set(['pinterest']);

export const HISTORY_PROVIDERS = [
  'facebook',
  'instagram',
  'threads',
  'youtube',
  'linkedin',
  'x',
  'tiktok',
  'pinterest',
  'bluesky',
  'reddit',
  'google_business',
  'mastodon',
  'telegram',
];
