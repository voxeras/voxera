import { buildTrackedDestination, slugify, InfluencerService } from '../src/modules/influencers/influencer.service';
import { buildCampaignContentRequest, parseCampaignContentResponse, ga4Service } from '../src/modules/analytics/ga4.service';
import { InfluencerModel } from '@voxera/db/models/influencer.model';
import { InfluencerCollaborationModel } from '@voxera/db/models/influencer-collaboration.model';
import { ShortLinkModel } from '@voxera/db/models/short-link.model';
import { LinkService } from '../src/modules/links/link.service';
import { mockQuery } from './setup/mock-query';

describe('influencer tracking', () => {
  it('builds UTM-tagged links that GA4 attributes to the creator', () => {
    const { url, utm } = buildTrackedDestination('https://shop.test/summer?ref=1', { campaignSlug: 'summer-drop', handle: '@Priya.Styles', provider: 'instagram' });
    const u = new URL(url);
    expect(u.searchParams.get('ref')).toBe('1');
    expect(utm).toEqual({ source: 'instagram', medium: 'social', campaign: 'summer-drop', content: 'priya-styles' });
    expect(u.searchParams.get('utm_content')).toBe('priya-styles');
  });
  it('rejects non-web links', () => {
    expect(() => buildTrackedDestination('javascript:alert(1)', { campaignSlug: 'x', handle: 'y', provider: 'z' })).toThrow();
    expect(slugify('Diwali Sale 2026!')).toBe('diwali-sale-2026');
  });
  it('asks GA4 for the right campaigns and reads its rows', () => {
    const req = buildCampaignContentRequest(30, ['summer-drop']) as any;
    expect(req.dimensionFilter.filter.inListFilter.values).toEqual(['summer-drop']);
    expect(parseCampaignContentResponse({ rows: [{ dimensionValues: [{ value: 'Summer-Drop' }, { value: 'priya-styles' }], metricValues: [{ value: '40' }, { value: '3' }, { value: '129.5' }] }] })).toEqual([
      { campaign: 'summer-drop', content: 'priya-styles', sessions: 40, conversions: 3, revenue: 129.5 },
    ]);
  });
});

describe('influencer report', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('rolls up spend, clicks, GA4 revenue, cost per click and ROI per creator', async () => {
    jest.spyOn(InfluencerModel, 'find').mockReturnValue(mockQuery([{ _id: 'i1', name: 'Priya', handles: [{ handle: '@priya' }], stage: 'active' }, { _id: 'i2', name: 'Unused', handles: [], stage: 'prospect' }]));
    jest.spyOn(InfluencerCollaborationModel, 'find').mockReturnValue(
      mockQuery([
        { _id: 'c1', influencerId: 'i1', linkCode: 'L1', utm: { campaign: 'summer', content: 'priya' }, fee: { amount: 200, currency: 'USD' }, promoRedemptions: 4 },
        { _id: 'c2', influencerId: 'i1', linkCode: 'L2', utm: { campaign: 'winter', content: 'priya' }, fee: { amount: 100, currency: 'USD' } },
      ])
    );
    jest.spyOn(ShortLinkModel, 'find').mockReturnValue(mockQuery([{ code: 'L1', clicks: 120 }, { code: 'L2', clicks: 30 }]));
    jest.spyOn(ga4Service, 'campaignContent').mockResolvedValue([
      { campaign: 'summer', content: 'priya', sessions: 100, conversions: 5, revenue: 450 },
      { campaign: 'winter', content: 'priya', sessions: 20, conversions: 1, revenue: 90 },
    ]);
    const report = await new InfluencerService().report('o', 'w');
    expect(report.ga4Connected).toBe(true);
    expect(report.rows).toHaveLength(1);
    expect(report.rows[0]).toMatchObject({ name: 'Priya', spend: 300, clicks: 150, sessions: 120, conversions: 6, revenue: 540, costPerClick: 2, roi: 80, promoRedemptions: 4 });
  });

  it('shows clicks without GA4 and leaves revenue unknown', async () => {
    jest.spyOn(InfluencerModel, 'find').mockReturnValue(mockQuery([{ _id: 'i1', name: 'Priya', handles: [], stage: 'active' }]));
    jest.spyOn(InfluencerCollaborationModel, 'find').mockReturnValue(mockQuery([{ _id: 'c1', influencerId: 'i1', linkCode: 'L1', utm: { campaign: 's', content: 'p' } }]));
    jest.spyOn(ShortLinkModel, 'find').mockReturnValue(mockQuery([{ code: 'L1', clicks: 7 }]));
    jest.spyOn(ga4Service, 'campaignContent').mockResolvedValue(null);
    const report = await new InfluencerService().report('o', 'w');
    expect(report.rows[0]).toMatchObject({ clicks: 7, revenue: null, roi: null });
  });

  it('creates a collaboration with a tracked short link', async () => {
    jest.spyOn(InfluencerModel, 'findOne').mockResolvedValue({ _id: 'i1', name: 'Priya', handles: [{ provider: 'instagram', handle: '@priya' }] } as never);
    const link = jest.spyOn(LinkService.prototype, 'create').mockResolvedValue({ code: 'abc', url: 'https://app.test/r/abc', clicks: 0 });
    const create = jest.spyOn(InfluencerCollaborationModel, 'create').mockImplementation((async (d: unknown) => d) as never);
    await new InfluencerService().createCollaboration('o', 'w', 'i1', { title: 'Reel', campaignName: 'Summer Drop', deliverables: '1 reel', destinationUrl: 'https://shop.test', promoCode: 'priya10' });
    expect(link.mock.calls[0]![2]).toContain('utm_campaign=summer-drop');
    expect(create.mock.calls[0]![0]).toMatchObject({ linkCode: 'abc', trackedUrl: 'https://app.test/r/abc', promoCode: 'PRIYA10', campaignSlug: 'summer-drop' });
  });
});
