import crypto from 'crypto';
import { Ga4ConnectionModel } from '../src/database/models/ga4-connection.model';
import { buildRunReportRequest, ga4Service, parseRunReportResponse } from '../src/modules/analytics/ga4.service';

const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const serviceAccountJson = JSON.stringify({
  type: 'service_account',
  client_email: 'voxera-reader@acme.iam.gserviceaccount.com',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
});

function mockGoogle(report: { status: number; body: unknown }) {
  const fetchMock = jest.fn(async (url: string) => {
    if (url.includes('oauth2.googleapis.com/token')) {
      return { ok: true, status: 200, json: async () => ({ access_token: 'ya29.test' }) };
    }
    return { ok: report.status < 400, status: report.status, json: async () => report.body };
  });
  (global as any).fetch = fetchMock;
  return fetchMock;
}

describe('GA4 traffic & conversions', () => {
  afterEach(() => jest.restoreAllMocks());

  it('asks GA4 for social sessions, key events and revenue by source/medium/campaign', () => {
    const body = buildRunReportRequest(30);
    expect(body.dateRanges).toEqual([{ startDate: '30daysAgo', endDate: 'today' }]);
    expect(body.dimensions.map((d) => d.name)).toEqual(['sessionSource', 'sessionMedium', 'sessionCampaignName']);
    expect(body.metrics.map((m) => m.name)).toEqual(['sessions', 'engagedSessions', 'keyEvents', 'totalRevenue']);
    const pattern = new RegExp(
      (body.dimensionFilter.orGroup.expressions[1].filter.stringFilter as { value: string }).value.replace('(?i)', ''),
      'i'
    );
    expect(pattern.test('voxera')).toBe(true);
    expect(pattern.test('l.instagram.com')).toBe(true);
    expect(pattern.test('google')).toBe(false);
  });

  it('parses rows and totals', () => {
    const parsed = parseRunReportResponse({
      rows: [
        { dimensionValues: [{ value: 'voxera' }, { value: 'social' }, { value: 'spring-sale' }], metricValues: [{ value: '120' }, { value: '80' }, { value: '9' }, { value: '450.5' }] },
        { dimensionValues: [{ value: 'l.instagram.com' }, { value: 'referral' }, { value: '(not set)' }], metricValues: [{ value: '30' }, { value: '12' }, { value: '1' }, { value: '0' }] },
      ],
    });
    expect(parsed.rows[1].campaign).toBe('');
    expect(parsed.totals).toEqual({ sessions: 150, engagedSessions: 92, conversions: 10, revenue: 450.5 });
    expect(parseRunReportResponse({}).rows).toEqual([]);
  });

  it('rejects bad property IDs and keys before calling Google', async () => {
    const fetchMock = mockGoogle({ status: 200, body: {} });
    await expect(ga4Service.connect('org-1', 'ws-1', 'u-1', { propertyId: 'G-ABC123', serviceAccountJson })).rejects.toThrow(/numeric GA4 property ID/);
    await expect(ga4Service.connect('org-1', 'ws-1', 'u-1', { propertyId: '123456789', serviceAccountJson: '{"type":"user"}' })).rejects.toThrow(/not a Google service account/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('verifies access, then stores the key encrypted', async () => {
    mockGoogle({ status: 200, body: { rows: [] } });
    const save = jest.spyOn(Ga4ConnectionModel, 'findOneAndUpdate').mockResolvedValue({} as never);
    jest.spyOn(Ga4ConnectionModel, 'findOne').mockReturnValue({
      lean: async () => ({ propertyId: '123456789', clientEmail: 'voxera-reader@acme.iam.gserviceaccount.com', lastCheckedAt: new Date(), lastError: null }),
    } as never);

    const status = await ga4Service.connect('org-1', 'ws-1', 'u-1', { propertyId: 'properties/123456789', serviceAccountJson });

    expect(status).toMatchObject({ connected: true, propertyId: '123456789' });
    const update = (save.mock.calls[0][1] as { $set: Record<string, unknown> }).$set;
    expect(update.propertyId).toBe('123456789');
    expect(JSON.stringify(update)).not.toContain('BEGIN PRIVATE KEY'); // never stored in plain text
    expect(update.privateKeyEncrypted).toHaveProperty('ciphertext');
  });

  it('explains how to grant access when Google returns 403', async () => {
    mockGoogle({ status: 403, body: { error: { message: 'User does not have sufficient permissions' } } });
    await expect(
      ga4Service.connect('org-1', 'ws-1', 'u-1', { propertyId: '123456789', serviceAccountJson })
    ).rejects.toThrow(/Add voxera-reader@acme\.iam\.gserviceaccount\.com as a Viewer/);
  });
});
