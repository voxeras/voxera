import { LANGUAGE_NAMES, mentionId, readJson, siteOf } from './util';
import { SourceError, type WebKind, type WebListeningSource, type WebMention } from './types';

/**
 * Webz.io Web Content API (filterWebContent). One query covers news, blogs, forums and reviews
 * through the site_type filter; `ts` returns only content crawled after the given time.
 * Billing: per call plus per result returned.
 */
const ENDPOINT = 'https://api.webz.io/filterWebContent';

const SITE_TYPE: Record<WebKind, string> = { news: 'news', blogs: 'blogs', forums: 'discussions', reviews: 'reviews' };
const KIND_OF: Record<string, WebKind> = { news: 'news', blogs: 'blogs', discussions: 'forums', reviews: 'reviews' };

/** Webz.io query syntax: the user's words, plus site type and language filters. */
export function buildWebzQuery(query: string, kinds: WebKind[], languages: string[] = []) {
  const terms = query.trim();
  const types = [...new Set(kinds.map((k) => SITE_TYPE[k]))];
  const parts = [terms.includes(' ') && !/["()]/.test(terms) ? `"${terms}"` : terms];
  if (types.length) parts.push(types.length === 1 ? `site_type:${types[0]}` : `(${types.map((t) => `site_type:${t}`).join(' OR ')})`);
  const langs = languages.map((l) => LANGUAGE_NAMES[l]?.webz).filter(Boolean);
  if (langs.length) parts.push(langs.length === 1 ? `language:${langs[0]}` : `(${langs.map((l) => `language:${l}`).join(' OR ')})`);
  return parts.join(' ');
}

export function mapWebzPost(post: any): WebMention | null {
  const url = String(post?.url || '');
  if (!url) return null;
  const kind = KIND_OF[String(post?.thread?.site_type || 'news')] || 'news';
  const title = String(post?.title || post?.thread?.title || '').trim();
  const text = String(post?.text || '').replace(/\s+/g, ' ').trim();
  return {
    id: mentionId(url),
    url,
    title,
    text: (!text ? title : title && !text.startsWith(title) ? `${title}. ${text}` : text).slice(0, 2000),
    author: String(post?.author || post?.thread?.site_full || '').trim() || siteOf(url),
    site: String(post?.thread?.site || siteOf(url)),
    kind,
    language: post?.language ? String(post.language) : null,
    publishedAt: new Date(post?.published || post?.crawled || Date.now()),
  };
}

export const webzSource: WebListeningSource = {
  vendorId: 'webz',
  requiredKeys: ['token'],
  async search(input, keys, fetchImpl = fetch) {
    const params = new URLSearchParams({
      token: keys.token!,
      format: 'json',
      q: buildWebzQuery(input.query, input.kinds, input.languages),
      sort: 'crawled',
      order: 'asc',
      ts: String(input.since.getTime()),
      size: String(Math.min(input.limit || 100, 100)),
    });
    const res = await fetchImpl(`${ENDPOINT}?${params}`, { signal: AbortSignal.timeout(20_000) });
    const body = await readJson(res);
    if (!res.ok) {
      const msg = body?.message || body?.error || `HTTP ${res.status}`;
      // 401/403: bad or out-of-credit token — retrying won't help.
      throw new SourceError(`Webz.io: ${msg}`, res.status === 429 || res.status >= 500);
    }
    const posts: any[] = Array.isArray(body?.posts) ? body.posts : [];
    const mentions = posts.map(mapWebzPost).filter((m): m is WebMention => Boolean(m));
    return { mentions, units: { call: 1, result: posts.length } };
  },
};
