import { LANGUAGE_NAMES, mentionId, readJson, siteOf } from './util';
import { SourceError, type WebKind, type WebListeningSource, type WebMention, type WebSearchResult } from './types';

/**
 * NewsAPI.ai (Event Registry) article search. Covers news and blogs (no forums or reviews).
 * Billing: per search; `dateStart` limits results to recent articles.
 */
const ENDPOINT = 'https://eventregistry.org/api/v1/article/getArticles';

const DATA_TYPE: Partial<Record<WebKind, string>> = { news: 'news', blogs: 'blog' };

export function mapNewsApiArticle(a: any): WebMention | null {
  const url = String(a?.url || '');
  if (!url) return null;
  const title = String(a?.title || '').trim();
  const body = String(a?.body || '').replace(/\s+/g, ' ').trim();
  return {
    id: mentionId(url),
    url,
    title,
    text: (title && body ? `${title}. ${body}` : title || body).slice(0, 2000),
    author: String(a?.authors?.[0]?.name || a?.source?.title || siteOf(url)),
    site: String(a?.source?.uri || siteOf(url)),
    kind: a?.dataType === 'blog' ? 'blogs' : 'news',
    language: a?.lang ? String(a.lang) : null,
    publishedAt: new Date(a?.dateTimePub || a?.dateTime || Date.now()),
  };
}

export const newsApiAiSource: WebListeningSource = {
  vendorId: 'newsapiai',
  requiredKeys: ['apiKey'],
  async search(input, keys, fetchImpl = fetch): Promise<WebSearchResult> {
    const dataType = input.kinds.map((k) => DATA_TYPE[k]).filter(Boolean);
    if (!dataType.length) return { mentions: [], units: {} };
    const lang = (input.languages || []).map((l) => LANGUAGE_NAMES[l]?.newsapi).filter(Boolean);
    const res = await fetchImpl(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'getArticles',
        apiKey: keys.apiKey,
        keyword: input.query,
        keywordLoc: 'body,title',
        resultType: 'articles',
        articlesSortBy: 'date',
        articlesCount: Math.min(input.limit || 100, 100),
        dateStart: input.since.toISOString().slice(0, 10),
        dataType,
        ...(lang.length ? { lang } : {}),
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const body = await readJson(res);
    if (!res.ok || body?.error) {
      throw new SourceError(`NewsAPI.ai: ${body?.error || body?.message || `HTTP ${res.status}`}`, res.status === 429 || res.status >= 500);
    }
    const since = input.since.getTime();
    const mentions = (body?.articles?.results || [])
      .map(mapNewsApiArticle)
      // dateStart is a day; drop what we already saw earlier that day.
      .filter((m: WebMention | null): m is WebMention => Boolean(m) && m!.publishedAt.getTime() > since);
    return { mentions, units: { search: 1 } };
  },
};
