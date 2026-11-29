import { ApiRequestError } from '@voxera/client-sdk';
import { getApiClient } from './api';

/**
 * Turns API failures into messages fit for a phone screen. Plan refusals get neutral wording:
 * store policy forbids in-app calls to action to buy or upgrade outside the store.
 */
export function friendlyError(error: unknown): Error {
  if (error instanceof ApiRequestError) {
    if (error.code === 'plan_feature') return new Error("This isn't included in your workspace's plan.");
    if (error.code === 'plan_limit') return new Error("Your workspace's plan limit has been reached.");
    if (error.status === 403) return new Error("You don't have permission to do this.");
    if (error.status >= 500) return new Error('Something went wrong on our side. Please try again.');
    return error;
  }
  if (error instanceof TypeError && /Network request failed/i.test(error.message)) {
    return new Error("You're offline or the server can't be reached.");
  }
  return error instanceof Error ? error : new Error('Something went wrong.');
}

function call<T>(promise: Promise<T>): Promise<T> {
  return promise.catch((error) => {
    throw friendlyError(error);
  });
}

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
    return call(getApiClient().request<T>(query(path, params)));
  },
  post<T = any>(path: string, body?: unknown): Promise<T> {
    return call(getApiClient().request<T>(path, {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    }));
  },
  /** POST with extra headers, e.g. a tenant other than the selected workspace. */
  postWith<T = any>(path: string, body: unknown, headers: Record<string, string>): Promise<T> {
    return call(getApiClient().request<T>(path, {
      method: 'POST',
      body: JSON.stringify(body),
      headers,
    }));
  },
  patch<T = any>(path: string, body?: unknown): Promise<T> {
    return call(getApiClient().request<T>(path, {
      method: 'PATCH',
      body: body === undefined ? undefined : JSON.stringify(body),
    }));
  },
  remove<T = any>(path: string): Promise<T> {
    return call(getApiClient().request<T>(path, { method: 'DELETE' }));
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
