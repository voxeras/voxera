/** Web listening: news, blogs, forums and review sites, from a data vendor. */
export type WebKind = 'news' | 'blogs' | 'forums' | 'reviews';
export const WEB_KINDS: WebKind[] = ['news', 'blogs', 'forums', 'reviews'];

export interface WebMention {
  /** Stable across vendors: built from the article URL, so the same article is stored once. */
  id: string;
  url: string;
  title: string;
  text: string;
  author: string;
  site: string;
  kind: WebKind;
  language: string | null;
  publishedAt: Date;
}

export interface WebSearchInput {
  query: string;
  kinds: WebKind[];
  /** Only mentions newer than this (the stream's last run), so we only pay for new results. */
  since: Date;
  languages?: string[];
  limit?: number;
}

export interface WebSearchResult {
  mentions: WebMention[];
  /** Billable units for this call, by the vendor's own units. */
  units: Record<string, number>;
}

export interface WebListeningSource {
  vendorId: string;
  /** Key fields this source needs (see the vendor catalog). */
  requiredKeys: string[];
  search(input: WebSearchInput, keys: Record<string, string>, fetchImpl?: typeof fetch): Promise<WebSearchResult>;
}

export class SourceError extends Error {
  constructor(message: string, readonly retryable: boolean) {
    super(message);
  }
}
