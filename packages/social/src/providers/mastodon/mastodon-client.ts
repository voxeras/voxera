import { ProviderRequestError, readJson } from '../../core/provider-http';

export function mastodonOrigin(input: string) {
  const trimmed = input.trim().replace(/\/$/, '');
  if (!trimmed) throw new ProviderRequestError('Enter the Mastodon server address', 400);
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const url = new URL(withProto);
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') {
    throw new ProviderRequestError('The Mastodon server address must use https', 400);
  }
  return url.origin;
}

export class MastodonClient {
  constructor(private readonly origin: string, private readonly accessToken: string) {}

  private async call(path: string, init?: RequestInit) {
    const headers = new Headers(init?.headers);
    if (this.accessToken) headers.set('Authorization', `Bearer ${this.accessToken}`);
    const response = await fetch(`${this.origin}${path}`, { ...init, headers });
    const data = await readJson(response);
    if (!response.ok) {
      throw new ProviderRequestError(data.error || data.error_description || response.statusText, response.status, data);
    }
    return data;
  }

  me() {
    return this.call('/api/v1/accounts/verify_credentials');
  }

  async statuses(accountId: string, maxId?: string) {
    const page = maxId ? `&max_id=${encodeURIComponent(maxId)}` : '';
    const rows = await this.call(`/api/v1/accounts/${accountId}/statuses?limit=20${page}`);
    return {
      items: (rows || []).map(mapStatus),
      nextPageToken: rows?.length ? rows[rows.length - 1].id : null,
    };
  }

  context(statusId: string) {
    return this.call(`/api/v1/statuses/${statusId}/context`);
  }

  createStatus(body: Record<string, unknown>) {
    return this.call('/api/v1/statuses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  editStatus(statusId: string, text: string) {
    return this.call(`/api/v1/statuses/${statusId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: text }),
    });
  }

  deleteStatus(statusId: string) {
    return this.call(`/api/v1/statuses/${statusId}`, { method: 'DELETE' });
  }

  action(statusId: string, name: 'reblog' | 'favourite' | 'bookmark' | 'unreblog' | 'unfavourite' | 'unbookmark') {
    return this.call(`/api/v1/statuses/${statusId}/${name}`, { method: 'POST' });
  }

  notifications() {
    return this.call('/api/v1/notifications?types[]=mention&types[]=status&limit=30');
  }

  async uploadMedia(url: string, mimeType: string) {
    const file = await fetch(url);
    if (!file.ok) throw new ProviderRequestError(`Could not read ${url}`, file.status);
    const bytes = Buffer.from(await file.arrayBuffer());
    const form = new FormData();
    form.append('file', new Blob([bytes], { type: mimeType || 'application/octet-stream' }), 'upload');
    return this.call('/api/v2/media', { method: 'POST', body: form });
  }
}

function mapStatus(status: any) {
  return {
    id: status.id,
    text: String(status.content || '').replace(/<[^>]+>/g, ''),
    createdAt: status.created_at,
    permalink: status.url,
    thumbnailUrl: status.media_attachments?.[0]?.preview_url || null,
    type: status.visibility,
    metrics: {
      likes: status.favourites_count,
      comments: status.replies_count,
      shares: status.reblogs_count,
    },
  };
}
