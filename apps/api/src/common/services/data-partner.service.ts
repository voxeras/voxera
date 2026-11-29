import { dataPartnerReady } from '../../config/index';
import { noteVendorResult, recordVendorUsage, vendorKeys, vendorState, VENDOR_UNAVAILABLE_MESSAGE } from '../vendors';

export const DATA_PARTNER_KINDS = [
  'listening',
  'competitors',
  'hashtags',
  'news',
  'blogs',
  'forums',
  'pinterest_comments',
  'snapchat',
  'benchmarks',
] as const;

export type DataPartnerKind = (typeof DATA_PARTNER_KINDS)[number];

export interface DataPartnerRow {
  id?: string;
  text?: string;
  url?: string;
  author?: string;
  handle?: string;
  followersCount?: number;
  provider?: string;
  metrics?: Record<string, number>;
  publishedAt?: string;
}

export interface DataPartnerResult {
  rows: DataPartnerRow[];
  note: string | null;
}

const TIMEOUT_MS = 12000;

export function dataPartnerNote(kind: DataPartnerKind): string {
  const labels: Record<DataPartnerKind, string> = {
    listening: 'Public mentions for this network need a data partner.',
    competitors: 'This network does not return competitor counts to a normal app.',
    hashtags: 'Trend volume needs a data partner.',
    news: 'News and web crawl need a data partner. Voxera does not scrape the open web.',
    blogs: 'Blog mentions need a data partner. Voxera does not scrape the open web.',
    forums: 'Forum mentions need a data partner. Voxera does not scrape the open web.',
    pinterest_comments: 'Pinterest does not return comments to a normal app.',
    snapchat: 'Snapchat is hidden until SNAPCHAT_CLIENT_ID is set or a data partner is configured.',
    benchmarks: 'Industry benchmarks need a data partner.',
  };
  if (!dataPartnerReady()) {
    return `${labels[kind]} Set DATA_PARTNER_URL and DATA_PARTNER_KEY to enable it.`;
  }
  return labels[kind];
}

export async function queryDataPartner(input: {
  kind: DataPartnerKind;
  query?: string;
  providers?: string[];
  organizationId?: string | null;
}): Promise<DataPartnerResult> {
  // Keys can be set in the admin console (Vendors) or by environment variables.
  const keys = await vendorKeys('data_partner');
  if (!keys.url || !keys.key) {
    return { rows: [], note: dataPartnerNote(input.kind) };
  }
  const state = await vendorState('data_partner', { organizationId: input.organizationId });
  if (!state.active) {
    return { rows: [], note: VENDOR_UNAVAILABLE_MESSAGE[state.reason] || 'Listening data is temporarily unavailable.' };
  }

  const started = Date.now();
  const finish = async (ok: boolean, results: number) => {
    noteVendorResult('data_partner', ok);
    await recordVendorUsage('data_partner', input.organizationId, { units: ok ? { call: 1, result: results } : {}, ok, latencyMs: Date.now() - started });
  };
  try {
    const response = await fetch(keys.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${keys.key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        kind: input.kind,
        query: input.query || '',
        providers: input.providers || [],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      await finish(response.status < 500 && response.status !== 429, 0);
      return {
        rows: [],
        note: `The data partner returned ${response.status}. ${dataPartnerNote(input.kind)}`,
      };
    }
    const body = (await response.json()) as { rows?: DataPartnerRow[]; items?: DataPartnerRow[] };
    const rows = Array.isArray(body.rows) ? body.rows : Array.isArray(body.items) ? body.items : [];
    const kept = rows.filter((row) => row && (row.id || row.text || row.url));
    await finish(true, kept.length);
    return {
      rows: kept,
      note: rows.length === 0 ? 'The data partner returned no rows.' : null,
    };
  } catch {
    await finish(false, 0);
    return { rows: [], note: 'The data partner did not respond.' };
  }
}
