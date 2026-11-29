import { ProviderRequestError, readJson } from '../../core/provider-http';

const API = 'https://oauth.reddit.com';
const AGENT = 'web:voxera:1.0';

export class RedditClient {
  constructor(private readonly accessToken: string) {}

  private async call(path: string, init?: RequestInit) {
    const headers = new Headers(init?.headers);
    headers.set('Authorization', `Bearer ${this.accessToken}`);
    headers.set('User-Agent', AGENT);
    const response = await fetch(path.startsWith('http') ? path : `${API}${path}`, { ...init, headers });
    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('json') ? await readJson(response) : { raw: await response.text() };
    if (!response.ok) {
      throw new ProviderRequestError(data.message || data.error || response.statusText, response.status, data);
    }
    return data;
  }

  async me() {
    return this.call('/api/v1/me');
  }

  async submissions(username: string, after?: string) {
    const page = after ? `&after=${encodeURIComponent(after)}` : '';
    const data = await this.call(`/user/${encodeURIComponent(username)}/submitted?limit=25${page}`);
    const children = data.data?.children || [];
    return {
      items: children.map((row: any) => mapThing(row.data)),
      nextPageToken: data.data?.after || null,
    };
  }

  async comments(articleId: string) {
    const id = articleId.replace(/^t3_/, '');
    const data = await this.call(`/comments/${id}?limit=50`);
    const listing = Array.isArray(data) ? data[1] : data;
    return flattenComments(listing?.data?.children || []);
  }

  async moderated() {
    const data = await this.call('/subreddits/mine/moderator?limit=100');
    return (data.data?.children || []).map((row: any) => String(row.data?.display_name || '').toLowerCase());
  }

  async inbox() {
    const data = await this.call('/message/inbox?limit=25');
    return data.data?.children || [];
  }

  form(path: string, fields: Record<string, string>) {
    return this.call(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields),
    });
  }

  async uploadImage(url: string, mimeType: string) {
    const file = await fetch(url);
    if (!file.ok) throw new ProviderRequestError(`Could not read ${url}`, file.status);
    const bytes = Buffer.from(await file.arrayBuffer());
    const filename = url.split('/').pop()?.split('?')[0] || 'image.jpg';
    const lease = await this.form('/api/media/asset.json', { filepath: filename, mimetype: mimeType || 'image/jpeg' });
    const action = lease.args?.action;
    const fields = lease.args?.fields;
    if (!action || !lease.asset?.asset_id) {
      throw new ProviderRequestError('Reddit did not return an image upload lease', 502, lease);
    }
    const form = new FormData();
    for (const field of fields || []) form.append(field.name, field.value);
    form.append('file', new Blob([bytes], { type: mimeType || 'image/jpeg' }), filename);
    const uploaded = await fetch(action, { method: 'POST', body: form });
    if (!uploaded.ok) {
      throw new ProviderRequestError(await uploaded.text() || 'Reddit image upload failed', uploaded.status);
    }
    return String(lease.asset.asset_id);
  }
}

function mapThing(data: any) {
  return {
    id: data.name,
    text: data.title ? `${data.title}${data.selftext ? `\n${data.selftext}` : ''}` : data.body || '',
    title: data.title || '',
    createdAt: data.created_utc ? new Date(data.created_utc * 1000).toISOString() : null,
    permalink: data.permalink ? `https://www.reddit.com${data.permalink}` : null,
    thumbnailUrl: typeof data.thumbnail === 'string' && data.thumbnail.startsWith('http') ? data.thumbnail : null,
    type: data.subreddit_name_prefixed || 'post',
    subreddit: data.subreddit,
    metrics: {
      score: data.score,
      comments: data.num_comments,
    },
  };
}

function flattenComments(children: any[]): any[] {
  const rows: any[] = [];
  for (const child of children) {
    if (child.kind !== 't1') continue;
    rows.push({
      id: child.data.name,
      text: child.data.body || '',
      author: child.data.author || 'reddit',
      createdAt: child.data.created_utc ? new Date(child.data.created_utc * 1000).toISOString() : null,
    });
    if (child.data.replies?.data?.children) rows.push(...flattenComments(child.data.replies.data.children));
  }
  return rows;
}
