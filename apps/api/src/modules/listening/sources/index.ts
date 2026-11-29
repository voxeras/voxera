import crypto from 'crypto';
import { getRedisClient } from '../../../config/redis';
import { logger } from '../../../common/utils/logger';
import { queryDataPartner } from '../../../common/services/data-partner.service';
import { noteVendorResult, recordVendorUsage, vendorKeys, vendorState, vendorsInOrder } from '../../../common/vendors';
import { webzSource } from './webz';
import { newsApiAiSource } from './newsapiai';
import { mentionId } from './util';
import { SourceError, type WebKind, type WebListeningSource, type WebMention, type WebSearchInput } from './types';

export * from './types';

const SOURCES: Record<string, WebListeningSource> = {
  webz: webzSource,
  newsapiai: newsApiAiSource,
};

const CACHE_MS = 15 * 60_000;
const memoryCache = new Map<string, { at: number; mentions: WebMention[] }>();

function cacheKey(vendorId: string, input: WebSearchInput) {
  // Same words, kinds and languages within the same 15 minutes → one paid call shared by every stream.
  const bucket = Math.floor(input.since.getTime() / CACHE_MS);
  const raw = JSON.stringify([vendorId, input.query.trim().toLowerCase(), [...input.kinds].sort(), [...(input.languages || [])].sort(), bucket]);
  return `listening:web:${crypto.createHash('sha1').update(raw).digest('hex')}`;
}

async function cacheGet(key: string): Promise<WebMention[] | null> {
  try {
    const redis = getRedisClient();
    if (redis.status === 'ready') {
      const raw = await redis.get(key);
      return raw ? (JSON.parse(raw) as WebMention[]).map((m) => ({ ...m, publishedAt: new Date(m.publishedAt) })) : null;
    }
  } catch {
    // fall through
  }
  const hit = memoryCache.get(key);
  return hit && Date.now() - hit.at < CACHE_MS ? hit.mentions : null;
}

async function cacheSet(key: string, mentions: WebMention[]) {
  try {
    const redis = getRedisClient();
    if (redis.status === 'ready') {
      await redis.set(key, JSON.stringify(mentions), 'PX', CACHE_MS);
      return;
    }
  } catch {
    // fall through
  }
  memoryCache.set(key, { at: Date.now(), mentions });
  if (memoryCache.size > 500) memoryCache.clear();
}

/** The older generic partner (DATA_PARTNER_URL) as a source; it meters its own calls. */
async function genericPartner(input: WebSearchInput, organizationId: string): Promise<{ mentions: WebMention[]; note: string | null }> {
  const mentions: WebMention[] = [];
  const notes: string[] = [];
  for (const kind of input.kinds.filter((k) => k !== 'reviews')) {
    const res = await queryDataPartner({ kind, query: input.query, providers: [kind], organizationId });
    if (res.note) notes.push(res.note);
    for (const row of res.rows) {
      const url = row.url ? String(row.url) : '';
      mentions.push({
        id: url ? mentionId(url) : `partner:${kind}:${String(row.id || row.text || '').slice(0, 120)}`,
        url,
        title: '',
        text: String(row.text || '').slice(0, 2000),
        author: String(row.author || row.handle || ''),
        site: '',
        kind: kind as WebKind,
        language: null,
        publishedAt: row.publishedAt ? new Date(row.publishedAt) : new Date(),
      });
    }
  }
  return { mentions, note: notes[0] || null };
}

/**
 * Web mentions for a listening stream. Vendors are tried in the order set in the admin
 * console (Vendors → Listening data); when one is off, has no key, or fails, the next is used.
 */
export async function searchWebMentions(
  input: WebSearchInput & { organizationId: string },
  fetchImpl: typeof fetch = fetch
): Promise<{ mentions: WebMention[]; vendorId: string | null; notes: string[] }> {
  const notes: string[] = [];
  if (!input.query.trim() || !input.kinds.length) return { mentions: [], vendorId: null, notes };

  for (const vendorId of await vendorsInOrder('listening')) {
    const state = await vendorState(vendorId, { organizationId: input.organizationId });
    if (!state.active) continue;

    if (vendorId === 'data_partner') {
      const res = await genericPartner(input, input.organizationId);
      if (res.mentions.length || !res.note) return { mentions: res.mentions, vendorId, notes };
      notes.push(res.note);
      continue;
    }

    const source = SOURCES[vendorId];
    if (!source) continue;
    const keys = await vendorKeys(vendorId);
    if (source.requiredKeys.some((k) => !keys[k])) continue;

    const key = cacheKey(vendorId, input);
    const cached = await cacheGet(key);
    if (cached) return { mentions: cached, vendorId, notes };

    const started = Date.now();
    try {
      const result = await source.search(input, keys, fetchImpl);
      noteVendorResult(vendorId, true);
      await recordVendorUsage(vendorId, input.organizationId, { units: result.units, ok: true, latencyMs: Date.now() - started });
      await cacheSet(key, result.mentions);
      return { mentions: result.mentions, vendorId, notes };
    } catch (err) {
      const retryable = err instanceof SourceError ? err.retryable : true;
      noteVendorResult(vendorId, !retryable);
      await recordVendorUsage(vendorId, input.organizationId, { ok: false, latencyMs: Date.now() - started });
      logger.warn({ err, vendorId }, 'Listening source failed; trying the next one');
      notes.push(err instanceof Error ? err.message : `${vendorId} failed`);
    }
  }
  if (!notes.length) notes.push('News, blog and forum mentions need a listening data vendor. An admin can switch one on in the admin console under Vendors.');
  return { mentions: [], vendorId: null, notes };
}
