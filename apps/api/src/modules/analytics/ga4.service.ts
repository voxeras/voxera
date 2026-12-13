import { Ga4ConnectionModel } from '@voxera/db/models/ga4-connection.model';
import { encryptionService } from '../../common/services/encryption.service';
import { googleServiceAccountToken } from '../../common/services/google-auth';
import { BadRequestError, NotFoundError } from '../../common/errors';

const GA4_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';

export interface Ga4TrafficRow {
  source: string;
  medium: string;
  campaign: string;
  sessions: number;
  engagedSessions: number;
  conversions: number;
  revenue: number;
}

export interface Ga4Traffic {
  propertyId: string;
  range: string;
  rows: Ga4TrafficRow[];
  totals: Omit<Ga4TrafficRow, 'source' | 'medium' | 'campaign'>;
}

/** Social sources we attribute: our own UTM tag plus the networks' own referrers. */
const SOCIAL_SOURCE_PATTERN =
  '(?i)^(voxera|facebook|fb|instagram|ig|linkedin|lnkd\\.in|x|twitter|t\\.co|tiktok|youtube|pinterest|threads|bluesky|bsky|reddit|mastodon|telegram|whatsapp|snapchat|m\\.facebook\\.com|l\\.facebook\\.com|l\\.instagram\\.com)';

function parseServiceAccount(raw: string): { clientEmail: string; privateKey: string } {
  let parsed: { client_email?: string; private_key?: string; type?: string };
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new BadRequestError('Paste the full service account JSON key file.');
  }
  if (parsed.type !== 'service_account' || !parsed.client_email || !parsed.private_key) {
    throw new BadRequestError('That JSON is not a Google service account key.');
  }
  return { clientEmail: parsed.client_email, privateKey: parsed.private_key };
}

function rangeToDays(range?: string): number {
  const days = Number(/^(\d+)d$/.exec(range || '')?.[1] || 30);
  return Math.min(Math.max(days, 1), 365);
}

/** Builds the GA4 Data API runReport body: traffic and key events from social sources. */
export function buildRunReportRequest(days: number) {
  return {
    dateRanges: [{ startDate: `${days}daysAgo`, endDate: 'today' }],
    dimensions: [{ name: 'sessionSource' }, { name: 'sessionMedium' }, { name: 'sessionCampaignName' }],
    metrics: [{ name: 'sessions' }, { name: 'engagedSessions' }, { name: 'keyEvents' }, { name: 'totalRevenue' }],
    dimensionFilter: {
      orGroup: {
        expressions: [
          { filter: { fieldName: 'sessionMedium', stringFilter: { matchType: 'EXACT', value: 'social', caseSensitive: false } } },
          { filter: { fieldName: 'sessionSource', stringFilter: { matchType: 'FULL_REGEXP', value: SOCIAL_SOURCE_PATTERN } } },
        ],
      },
    },
    orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
    limit: 100,
  };
}

/** Converts a GA4 runReport response into rows and totals. */
export function parseRunReportResponse(body: {
  rows?: Array<{ dimensionValues?: Array<{ value?: string }>; metricValues?: Array<{ value?: string }> }>;
}): Pick<Ga4Traffic, 'rows' | 'totals'> {
  const rows: Ga4TrafficRow[] = (body.rows || []).map((row) => {
    const d = row.dimensionValues || [];
    const m = (row.metricValues || []).map((value) => Number(value.value) || 0);
    return {
      source: d[0]?.value || '(direct)',
      medium: d[1]?.value || '(none)',
      campaign: d[2]?.value && d[2].value !== '(not set)' ? d[2].value : '',
      sessions: m[0] || 0,
      engagedSessions: m[1] || 0,
      conversions: m[2] || 0,
      revenue: Math.round((m[3] || 0) * 100) / 100,
    };
  });
  const totals = rows.reduce(
    (sum, row) => ({
      sessions: sum.sessions + row.sessions,
      engagedSessions: sum.engagedSessions + row.engagedSessions,
      conversions: sum.conversions + row.conversions,
      revenue: Math.round((sum.revenue + row.revenue) * 100) / 100,
    }),
    { sessions: 0, engagedSessions: 0, conversions: 0, revenue: 0 }
  );
  return { rows, totals };
}

async function runReport(propertyId: string, clientEmail: string, privateKey: string, days: number, request: unknown = buildRunReportRequest(days)) {
  const token = await googleServiceAccountToken({ clientEmail, privateKey, scope: GA4_SCOPE });
  const response = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:runReport`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    }
  );
  const body = (await response.json()) as { error?: { message?: string; status?: string } };
  if (!response.ok) {
    if (response.status === 403) {
      throw new BadRequestError(
        `Google Analytics denied access. Add ${clientEmail} as a Viewer on GA4 property ${propertyId}.`
      );
    }
    throw new BadRequestError(`Google Analytics error: ${body.error?.message || response.status}`);
  }
  return body;
}

/** GA4 report of sessions, key events and revenue per campaign and utm_content, for the given campaigns. */
export function buildCampaignContentRequest(days: number, campaigns: string[]) {
  return {
    dateRanges: [{ startDate: `${days}daysAgo`, endDate: 'today' }],
    dimensions: [{ name: 'sessionCampaignName' }, { name: 'sessionManualAdContent' }],
    metrics: [{ name: 'sessions' }, { name: 'keyEvents' }, { name: 'totalRevenue' }],
    dimensionFilter: { filter: { fieldName: 'sessionCampaignName', inListFilter: { values: campaigns.slice(0, 50), caseSensitive: false } } },
    limit: 1000,
  };
}

export function parseCampaignContentResponse(body: { rows?: Array<{ dimensionValues?: Array<{ value?: string }>; metricValues?: Array<{ value?: string }> }> }) {
  return (body.rows || []).map((row) => {
    const d = row.dimensionValues || [];
    const m = (row.metricValues || []).map((v) => Number(v.value) || 0);
    return { campaign: (d[0]?.value || '').toLowerCase(), content: (d[1]?.value || '').toLowerCase(), sessions: m[0] || 0, conversions: m[1] || 0, revenue: Math.round((m[2] || 0) * 100) / 100 };
  });
}

export class Ga4Service {
  /** Per-creator results for influencer collaborations. Null when GA4 isn't connected. */
  async campaignContent(organizationId: string, workspaceId: string, campaigns: string[], days = 90) {
    if (!campaigns.length) return [];
    const connection = await Ga4ConnectionModel.findOne({ organizationId, workspaceId, deletedAt: null });
    if (!connection) return null;
    const body = await runReport(connection.propertyId, connection.clientEmail, encryptionService.decrypt(connection.privateKeyEncrypted as never), days, buildCampaignContentRequest(days, campaigns));
    return parseCampaignContentResponse(body as never);
  }

  async status(organizationId: string, workspaceId: string) {
    const connection = await Ga4ConnectionModel.findOne({ organizationId, workspaceId, deletedAt: null }).lean();
    if (!connection) return { connected: false as const };
    return {
      connected: true as const,
      propertyId: connection.propertyId,
      clientEmail: connection.clientEmail,
      lastCheckedAt: connection.lastCheckedAt,
      lastError: connection.lastError,
    };
  }

  /** Verifies access with a real query before saving, so a bad key is rejected up front. */
  async connect(organizationId: string, workspaceId: string, userId: string, input: { propertyId: string; serviceAccountJson: string }) {
    const propertyId = String(input.propertyId || '').trim().replace(/^properties\//, '');
    if (!/^\d{5,}$/.test(propertyId)) throw new BadRequestError('Enter the numeric GA4 property ID (Admin → Property details).');
    const { clientEmail, privateKey } = parseServiceAccount(input.serviceAccountJson);
    await runReport(propertyId, clientEmail, privateKey, 7);
    await Ga4ConnectionModel.findOneAndUpdate(
      { organizationId, workspaceId },
      {
        $set: {
          propertyId,
          clientEmail,
          privateKeyEncrypted: encryptionService.encrypt(privateKey),
          connectedBy: userId,
          lastCheckedAt: new Date(),
          lastError: null,
          deletedAt: null,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
    return this.status(organizationId, workspaceId);
  }

  async disconnect(organizationId: string, workspaceId: string) {
    await Ga4ConnectionModel.updateOne({ organizationId, workspaceId, deletedAt: null }, { $set: { deletedAt: new Date() } });
    return { connected: false as const };
  }

  async traffic(organizationId: string, workspaceId: string, range?: string): Promise<Ga4Traffic> {
    const connection = await Ga4ConnectionModel.findOne({ organizationId, workspaceId, deletedAt: null });
    if (!connection) throw new NotFoundError('Google Analytics is not connected for this workspace.');
    const days = rangeToDays(range);
    try {
      const body = await runReport(
        connection.propertyId,
        connection.clientEmail,
        encryptionService.decrypt(connection.privateKeyEncrypted as never),
        days
      );
      connection.lastCheckedAt = new Date();
      connection.lastError = null;
      await connection.save();
      return { propertyId: connection.propertyId, range: `${days}d`, ...parseRunReportResponse(body as never) };
    } catch (err) {
      connection.lastError = err instanceof Error ? err.message : 'Unknown error';
      await connection.save();
      throw err;
    }
  }
}

export const ga4Service = new Ga4Service();
