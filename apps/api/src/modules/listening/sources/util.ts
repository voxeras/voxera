import crypto from 'crypto';

/** Same article, same id: drop tracking parameters, fragments and trailing slashes before hashing. */
export function normalizeUrl(raw: string) {
  try {
    const u = new URL(raw);
    u.hash = '';
    for (const key of [...u.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid|mc_|ref$|ref_src$|igshid$)/i.test(key)) u.searchParams.delete(key);
    }
    u.hostname = u.hostname.replace(/^www\./, '').toLowerCase();
    const path = u.pathname.replace(/\/+$/, '') || '/';
    const qs = u.searchParams.toString();
    return `${u.protocol}//${u.hostname}${path}${qs ? `?${qs}` : ''}`;
  } catch {
    return raw.trim();
  }
}

export function mentionId(url: string) {
  return `web:${crypto.createHash('sha1').update(normalizeUrl(url)).digest('hex').slice(0, 24)}`;
}

export function siteOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export async function readJson(res: Response): Promise<any> {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { message: text.slice(0, 200) };
  }
}

/** ISO 639-1 → the language names Webz.io and NewsAPI.ai use in queries. */
export const LANGUAGE_NAMES: Record<string, { webz: string; newsapi: string }> = {
  en: { webz: 'english', newsapi: 'eng' },
  hi: { webz: 'hindi', newsapi: 'hin' },
  ta: { webz: 'tamil', newsapi: 'tam' },
  te: { webz: 'telugu', newsapi: 'tel' },
  bn: { webz: 'bengali', newsapi: 'ben' },
  mr: { webz: 'marathi', newsapi: 'mar' },
  gu: { webz: 'gujarati', newsapi: 'guj' },
  kn: { webz: 'kannada', newsapi: 'kan' },
  ml: { webz: 'malayalam', newsapi: 'mal' },
  es: { webz: 'spanish', newsapi: 'spa' },
  pt: { webz: 'portuguese', newsapi: 'por' },
  fr: { webz: 'french', newsapi: 'fra' },
};
