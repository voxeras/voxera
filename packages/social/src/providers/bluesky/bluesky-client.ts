import type { JsonWebKey } from 'crypto';
import { readJson } from '../../core/provider-http';
import { ProviderRequestError } from '../../core/provider-http';
import { dpopFetch } from './dpop';

export interface BlueskySession {
  accessToken: string;
  refreshToken?: string | null;
  did: string;
  pds: string;
  handle?: string;
  privateJwk: JsonWebKey;
  publicJwk: JsonWebKey;
}

export class BlueskyClient {
  constructor(private readonly session: BlueskySession) {}

  private async xrpc(path: string, init?: RequestInit) {
    const url = `${this.session.pds.replace(/\/$/, '')}/xrpc/${path}`;
    const response = await dpopFetch(url, this.session, { ...init, accessToken: this.session.accessToken });
    const data = await readJson(response);
    if (!response.ok) {
      throw new ProviderRequestError(data.message || data.error || response.statusText, response.status, data);
    }
    return data;
  }

  async profile() {
    return this.xrpc(`app.bsky.actor.getProfile?actor=${encodeURIComponent(this.session.did)}`);
  }

  async authorFeed(cursor?: string) {
    const page = cursor ? `&cursor=${encodeURIComponent(cursor)}` : '';
    const data = await this.xrpc(`app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(this.session.did)}&limit=25${page}`);
    return {
      items: (data.feed || []).map((row: any) => mapPost(row.post)),
      nextPageToken: data.cursor || null,
    };
  }

  async notifications() {
    const data = await this.xrpc('app.bsky.notification.listNotifications?limit=30');
    return (data.notifications || []).filter((item: any) => item.reason === 'reply' || item.reason === 'mention');
  }

  async createRecord(collection: string, record: Record<string, unknown>) {
    return this.xrpc('com.atproto.repo.createRecord', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repo: this.session.did, collection, record }),
    });
  }

  async deletePost(rkey: string) {
    await this.xrpc('com.atproto.repo.deleteRecord', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repo: this.session.did,
        collection: 'app.bsky.feed.post',
        rkey,
      }),
    });
  }

  async uploadImages(urls: string[]) {
    const images = [];
    for (const url of urls.slice(0, 4)) {
      const file = await fetch(url);
      if (!file.ok) throw new ProviderRequestError(`Could not read image ${url}`, file.status);
      const bytes = Buffer.from(await file.arrayBuffer());
      const mime = file.headers.get('content-type') || 'image/jpeg';
      const uploaded = await dpopFetch(`${this.session.pds}/xrpc/com.atproto.repo.uploadBlob`, this.session, {
        method: 'POST',
        accessToken: this.session.accessToken,
        headers: { 'Content-Type': mime },
        body: bytes,
      });
      const data = await readJson(uploaded);
      if (!uploaded.ok) throw new ProviderRequestError(data.message || 'Image upload failed', uploaded.status, data);
      images.push({ alt: '', image: data.blob });
    }
    return images;
  }
}

export function mapPost(post: any) {
  const uri = post?.uri || '';
  const rkey = uri.split('/').pop() || uri;
  return {
    id: rkey,
    uri,
    cid: post?.cid,
    text: post?.record?.text || '',
    createdAt: post?.record?.createdAt,
    permalink: post?.author?.handle ? `https://bsky.app/profile/${post.author.handle}/post/${rkey}` : null,
    thumbnailUrl: post?.embed?.images?.[0]?.thumb || null,
    type: 'post',
    metrics: {
      likes: post?.likeCount,
      comments: post?.replyCount,
      shares: post?.repostCount,
    },
  };
}

export function graphemeLength(text: string) {
  const Segmenter = (Intl as any).Segmenter;
  if (Segmenter) return [...new Segmenter().segment(text)].length;
  return [...text].length;
}
