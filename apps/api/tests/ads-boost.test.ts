import { AdsService, boostTotal } from '../src/modules/ads/ads.service';
import { AdAccountModel } from '@voxera/db/models/ad-account.model';
import { AdCampaignModel } from '@voxera/db/models/ad-campaign.model';
import { PublicationModel } from '@voxera/db/models/publication.model';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { encryptionService } from '../src/common/services/encryption.service';
import * as notify from '../src/modules/notifications/workspace-notify';
import { mockQuery } from './setup/mock-query';

const token = JSON.stringify(encryptionService.encrypt('meta-token'));
const json = (body: unknown) => ({ ok: true, status: 200, text: async () => JSON.stringify(body), json: async () => body });

function stubMeta() {
  const fetch = jest.fn(async (url: string) => {
    if (url.endsWith('/campaigns')) return json({ id: 'C1' });
    if (url.endsWith('/adsets')) return json({ id: 'S1' });
    if (url.endsWith('/adcreatives')) return json({ id: 'CR1' });
    if (url.endsWith('/ads')) return json({ id: 'A1' });
    return json({});
  });
  global.fetch = fetch as never;
  return fetch;
}

describe('boost', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(notify, 'notifyWorkspaceMembers').mockResolvedValue(undefined);
  });

  const setup = (threshold: number, status = 'published') => {
    jest.spyOn(PublicationModel, 'findOne').mockReturnValue(mockQuery({ _id: 'p1', status, providerPublicationId: '123_456', socialProviderAccountId: 's1', content: { text: 'Summer menu is here' } }));
    jest.spyOn(SocialProviderAccountModel, 'findById').mockReturnValue(mockQuery({ provider: 'facebook' }));
    jest.spyOn(AdAccountModel, 'findOne').mockResolvedValue({ _id: 'ad1', provider: 'facebook', externalAccountId: '999', credentialsEncrypted: token, approvalThreshold: threshold } as never);
    const created: Record<string, unknown>[] = [];
    jest.spyOn(AdCampaignModel, 'create').mockImplementation((async (doc: Record<string, unknown>) => {
      created.push(doc);
      return { _id: 'camp1', ...doc };
    }) as never);
    const update = jest.spyOn(AdCampaignModel, 'updateOne').mockResolvedValue({} as never);
    jest.spyOn(AdCampaignModel, 'findById').mockImplementation((async () => ({ _id: 'camp1', ...created[0], ...(update.mock.calls[0]?.[1] as object) })) as never);
    return { created, update };
  };

  it('sends the end date and ages to Meta and needs no approval under the limit', async () => {
    const fetch = stubMeta();
    setup(1000);
    const r = await new AdsService().boostPublication('o', 'w', 'u1', { publicationId: 'p1', adAccountId: 'ad1', dailyBudget: 10, days: 7, country: 'IN', ageMin: 21, ageMax: 45 });
    const adset = JSON.parse((fetch.mock.calls.find((c) => String(c[0]).endsWith('/adsets'))![1] as RequestInit).body as string);
    expect(adset.end_time).toBeTruthy();
    expect(adset.targeting).toMatchObject({ geo_locations: { countries: ['IN'] }, age_min: 21, age_max: 45 });
    expect(r).toMatchObject({ totalBudget: 70, needsApproval: false, name: 'Boost: Summer menu is here' });
  });

  it('holds boosts above the spend limit for approval', async () => {
    stubMeta();
    setup(50);
    const r = await new AdsService().boostPublication('o', 'w', 'u1', { publicationId: 'p1', adAccountId: 'ad1', dailyBudget: 10, days: 7, country: 'IN' });
    expect(r.needsApproval).toBe(true);
    expect(notify.notifyWorkspaceMembers).toHaveBeenCalledWith(expect.objectContaining({ title: 'Boost needs approval' }));
  });

  it('refuses unpublished posts', async () => {
    setup(0, 'scheduled');
    await expect(new AdsService().boostPublication('o', 'w', 'u1', { publicationId: 'p1', adAccountId: 'ad1', dailyBudget: 10, days: 7, country: 'IN' })).rejects.toThrow(/Only published posts/);
  });

  it('keeps the creator from approving their own boost, and blocks switching it on until approved', async () => {
    const campaign = { _id: 'c1', createdBy: 'u1', status: 'paused', networkCampaignId: 'C1', networkAdId: 'A1', approval: { required: true, approvedBy: null, approvedAt: null }, markModified: jest.fn(), save: jest.fn() };
    jest.spyOn(AdCampaignModel, 'findOne').mockResolvedValue(campaign as never);
    await expect(new AdsService().enableCampaign('o', 'w', 'c1')).rejects.toThrow(/needs approval/);
    await expect(new AdsService().approveCampaign('o', 'w', 'u1', 'c1')).rejects.toThrow(/Someone other than/);
    await new AdsService().approveCampaign('o', 'w', 'u2', 'c1');
    expect(campaign.approval).toMatchObject({ approvedBy: 'u2' });
  });

  it('counts open-ended campaigns as a month', () => {
    expect(boostTotal(10, null)).toBe(300);
    expect(boostTotal(12.5, 4)).toBe(50);
  });
});

describe('ad results', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('derives CTR and cost per click', () => {
    const { withRates } = require('../src/modules/ads/ads.service');
    expect(withRates({ impressions: 2000, clicks: 50, spend: 25 })).toMatchObject({ ctr: 2.5, cpc: 0.5 });
    expect(withRates({ impressions: 0, clicks: 0, spend: 0 })).toMatchObject({ ctr: 0, cpc: null });
  });

  it('stores fresh numbers, and keeps the last good ones when a refresh fails', async () => {
    const campaign: any = { _id: 'k1', adAccountId: 'a1', networkCampaignId: 'C1', results: null };
    jest.spyOn(AdCampaignModel, 'find').mockReturnValue(mockQuery([campaign]));
    jest.spyOn(AdAccountModel, 'findOne').mockResolvedValue({ provider: 'facebook', externalAccountId: 'act_1', credentialsEncrypted: token } as never);
    const update = jest.spyOn(AdCampaignModel, 'updateOne').mockResolvedValue({} as never);
    global.fetch = jest.fn(async () => json({ data: [{ impressions: '1000', clicks: '20', spend: '12.5', reach: '800' }] })) as never;

    expect(await new AdsService().syncAllInsights()).toMatchObject({ checked: 1, synced: 1 });
    expect((update.mock.calls[0][1] as any).$set.results).toMatchObject({ impressions: 1000, clicks: 20, spend: 12.5, reach: 800, error: null });

    global.fetch = jest.fn(async () => ({ ok: false, status: 400, text: async () => JSON.stringify({ error: { message: 'Token expired' } }) })) as never;
    expect(await new AdsService().syncAllInsights()).toMatchObject({ failed: 1 });
    expect((update.mock.calls[1][1] as any).$set.results).toMatchObject({ impressions: 1000, spend: 12.5, error: 'Token expired' });
  });

  it('sums spend per network and per account for the summary', async () => {
    const mk = (id: string, provider: string, adAccountId: string, r: any) => ({
      _id: id, provider, adAccountId, name: id, status: 'on', approval: { required: false }, results: r, toString: () => id,
    });
    jest.spyOn(AdCampaignModel, 'find').mockReturnValue(
      mockQuery([
        mk('k1', 'facebook', 'a1', { impressions: 1000, clicks: 10, spend: 5 }),
        mk('k2', 'facebook', 'a1', { impressions: 3000, clicks: 30, spend: 15 }),
        mk('k3', 'tiktok', 'a2', null),
      ])
    );
    jest.spyOn(AdAccountModel, 'find').mockReturnValue(mockQuery([{ _id: 'a1', provider: 'facebook', externalAccountId: 'act_1', approvalThreshold: 100 }]));
    const s = await new AdsService().summary('org', 'ws');
    expect(s.totals).toMatchObject({ spend: 20, impressions: 4000, clicks: 40, ctr: 1, cpc: 0.5 });
    expect(s.byProvider.find((p: any) => p.provider === 'facebook')).toMatchObject({ campaigns: 2, spend: 20 });
    expect(s.accounts[0]).toMatchObject({ spend: 20, approvalThreshold: 100 });
    expect(s.campaigns[0].name).toBe('k2');
  });
});

describe('LinkedIn boost', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(notify, 'notifyWorkspaceMembers').mockResolvedValue(undefined);
  });
  const { linkedInCampaignBody } = require('../src/modules/ads/ads.service');
  const li = (body: unknown, id?: string) => ({ ok: true, status: 201, headers: { get: (h: string) => (h === 'x-restli-id' ? id || null : null) }, text: async () => JSON.stringify(body), json: async () => body });

  it('builds a paused Sponsored Content campaign in the account currency with location and seniority targeting', () => {
    const body = linkedInCampaignBody('5001', '77', 'INR', { name: 'Boost: hiring', dailyBudget: 1500, country: 'in', endsAt: new Date('2026-12-05T00:00:00Z'), seniorities: [5, 6, 99] }, new Date('2026-11-28T00:00:00Z'));
    expect(body).toMatchObject({
      account: 'urn:li:sponsoredAccount:5001',
      campaignGroup: 'urn:li:sponsoredCampaignGroup:77',
      status: 'PAUSED',
      type: 'SPONSORED_UPDATES',
      dailyBudget: { amount: '1500.00', currencyCode: 'INR' },
      runSchedule: { start: Date.parse('2026-11-28T00:00:00Z'), end: Date.parse('2026-12-05T00:00:00Z') },
    });
    expect(body.targetingCriteria.include.and).toEqual([
      { or: { 'urn:li:adTargetingFacet:locations': ['urn:li:geo:102713980'] } },
      { or: { 'urn:li:adTargetingFacet:seniorities': ['urn:li:seniority:5', 'urn:li:seniority:6'] } },
    ]);
    expect(() => linkedInCampaignBody('1', '2', 'USD', { name: 'x', dailyBudget: 10, country: 'ZZ' })).toThrow(/supports these countries/);
  });

  it('boosts a Company Page post: group, campaign and creative, all paused', async () => {
    jest.spyOn(PublicationModel, 'findOne').mockReturnValue(mockQuery({ _id: 'p1', status: 'published', providerPublicationId: 'urn:li:share:7001', socialProviderAccountId: 's1', content: { text: 'We are hiring' } }));
    jest.spyOn(SocialProviderAccountModel, 'findById').mockReturnValue(mockQuery({ provider: 'linkedin', providerAccountType: 'linkedin_organization' }));
    jest.spyOn(AdAccountModel, 'findOne').mockResolvedValue({ _id: 'ad1', provider: 'linkedin', externalAccountId: '5001', credentialsEncrypted: token, approvalThreshold: 0 } as never);
    jest.spyOn(AdCampaignModel, 'create').mockImplementation((async (doc: Record<string, unknown>) => ({ _id: 'camp1', ...doc })) as never);
    jest.spyOn(AdCampaignModel, 'updateOne').mockResolvedValue({} as never);
    jest.spyOn(AdCampaignModel, 'findById').mockImplementation((async () => ({ _id: 'camp1', name: 'Boost', provider: 'linkedin', status: 'paused', networkGroupId: '77', approval: {} })) as never);
    const fetch = jest.fn(async (url: string) => {
      if (url.endsWith('/adAccounts/5001')) return li({ currency: 'INR' });
      if (url.endsWith('/adCampaignGroups')) return li({}, '77');
      if (url.endsWith('/adCampaigns')) return li({}, '88');
      if (url.endsWith('/creatives')) return li({}, 'urn:li:sponsoredCreative:99');
      return li({});
    });
    global.fetch = fetch as never;
    await new AdsService().boostPublication('o', 'w', 'u1', { publicationId: 'p1', adAccountId: 'ad1', dailyBudget: 1500, days: 7, country: 'IN', seniorities: [6] });
    const campaign = JSON.parse((fetch.mock.calls.find((c) => String(c[0]).endsWith('/adCampaigns'))![1] as RequestInit).body as string);
    expect(campaign).toMatchObject({ campaignGroup: 'urn:li:sponsoredCampaignGroup:77', dailyBudget: { currencyCode: 'INR' } });
    const creative = JSON.parse((fetch.mock.calls.find((c) => String(c[0]).endsWith('/creatives'))![1] as RequestInit).body as string);
    expect(creative).toMatchObject({ campaign: 'urn:li:sponsoredCampaign:88', content: { reference: 'urn:li:share:7001' } });
    expect((AdCampaignModel.create as jest.Mock).mock.calls[0][0]).toMatchObject({ status: 'paused', networkGroupId: '77', networkCampaignId: '88' });
  });

  it('refuses to boost a personal profile post', async () => {
    jest.spyOn(PublicationModel, 'findOne').mockReturnValue(mockQuery({ _id: 'p1', status: 'published', providerPublicationId: 'urn:li:share:1', socialProviderAccountId: 's1' }));
    jest.spyOn(SocialProviderAccountModel, 'findById').mockReturnValue(mockQuery({ provider: 'linkedin', providerAccountType: 'linkedin_profile' }));
    jest.spyOn(AdAccountModel, 'findOne').mockResolvedValue({ _id: 'ad1', provider: 'linkedin', externalAccountId: '5001', credentialsEncrypted: token } as never);
    await expect(new AdsService().boostPublication('o', 'w', 'u1', { publicationId: 'p1', adAccountId: 'ad1', dailyBudget: 10, days: 7, country: 'US' })).rejects.toThrow(/Company Page posts/);
  });

  it('reads LinkedIn spend from ad analytics', async () => {
    const campaign: any = { _id: 'k1', adAccountId: 'a1', networkCampaignId: '88', results: null };
    jest.spyOn(AdCampaignModel, 'find').mockReturnValue(mockQuery([campaign]));
    jest.spyOn(AdAccountModel, 'findOne').mockResolvedValue({ provider: 'linkedin', externalAccountId: '5001', credentialsEncrypted: token } as never);
    const update = jest.spyOn(AdCampaignModel, 'updateOne').mockResolvedValue({} as never);
    const fetch = jest.fn(async () => li({ elements: [{ impressions: 4200, clicks: 63, costInLocalCurrency: '2310.5' }] }));
    global.fetch = fetch as never;
    await new AdsService().syncAllInsights();
    expect(String((fetch.mock.calls[0] as unknown[])[0])).toContain('campaigns=List(urn%3Ali%3AsponsoredCampaign%3A88)');
    expect((update.mock.calls[0][1] as any).$set.results).toMatchObject({ impressions: 4200, clicks: 63, spend: 2310.5 });
  });
});
