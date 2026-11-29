import { VendorConfigModel } from '@voxera/db/models/vendor-config.model';
import { VendorUsageModel } from '@voxera/db/models/vendor-usage.model';
import { CreatorProfileCacheModel } from '@voxera/db/models/creator-profile-cache.model';
import { InfluencerModel } from '@voxera/db/models/influencer.model';
import { encryptVendorKeys } from '@voxera/db';
import { resetVendorState, setVendorDbReadyForTests } from '../src/common/vendors';
import * as orgLimit from '../src/common/middleware/org-rate-limit';
import { buildModashSearch, mapModashReport, modashProvider } from '../src/modules/influencers/discovery/modash';
import { DiscoveryService } from '../src/modules/influencers/discovery/discovery.service';

const lean = <T>(v: T) => ({ lean: async () => v, select: () => ({ lean: async () => v }) });
const res = (body: unknown, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });

const report = {
  profile: {
    profile: { userId: '173560420', username: 'ravi.eats', fullname: 'Ravi Eats', url: 'https://instagram.com/ravi.eats', followers: 120000, engagementRate: 0.034 },
    country: 'IN',
    bio: 'Street food',
    audience: {
      credibility: 0.82,
      geoCountries: [{ code: 'IN', name: 'India', weight: 0.71 }, { code: 'AE', name: 'UAE', weight: 0.06 }],
      genders: [{ code: 'MALE', weight: 0.55 }],
      ages: [{ code: '18-24', weight: 0.4 }],
    },
  },
};

describe('Modash adapter', () => {
  it('builds a search: followers range, engagement, hashtags as relevance, audience country', () => {
    const body = buildModashSearch({ network: 'instagram', keywords: '#streetfood @zomato vegan recipes', followersMin: 10_000, followersMax: 500_000, engagementRateMin: 0.02, audienceLocationIds: [304716], credibilityMin: 0.7, page: 2 });
    expect(body).toEqual({
      page: 1,
      sort: { field: 'followers', direction: 'desc' },
      filter: {
        influencer: { followers: { min: 10_000, max: 500_000 }, engagementRate: 0.02, relevance: ['#streetfood', '@zomato'], keywords: 'vegan recipes' },
        audience: { location: [{ id: 304716, weight: 0.2 }], credibility: 0.7 },
      },
    });
  });

  it('maps search results and reports, and sends the key as a bearer token', async () => {
    const fetch = jest.fn().mockResolvedValue(res({ total: 230, lookalikes: [{ userId: '1', profile: { username: 'a', fullname: 'A', followers: 5000, engagementRate: 0.05 } }, { profile: {} }] }));
    const out = await modashProvider.search({ network: 'tiktok', page: 1 }, 'key-1', fetch as never);
    expect(fetch.mock.calls[0][0]).toBe('https://api.modash.io/v1/tiktok/search');
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer key-1');
    expect(out).toMatchObject({ total: 230, creators: [{ externalId: '1', username: 'a', followers: 5000, engagementRate: 0.05, network: 'tiktok' }] });
    expect(mapModashReport('instagram', '173560420', report)).toMatchObject({
      username: 'ravi.eats',
      country: 'IN',
      audience: { credibility: 0.82, topCountries: [{ code: 'IN', share: 0.71 }, { code: 'AE', share: 0.06 }] },
    });
  });

  it('explains key and credit problems', async () => {
    await expect(modashProvider.search({ network: 'instagram' }, 'k', jest.fn().mockResolvedValue(res({ error: true, message: 'x' }, 401)) as never)).rejects.toThrow(/rejected the API key/);
    await expect(modashProvider.profile('instagram', '1', 'k', jest.fn().mockResolvedValue(res({}, 402)) as never)).rejects.toThrow(/out of credits/);
  });
});

describe('discovery service', () => {
  const cfg = { vendorId: 'modash', enabled: true, priority: 1, rollout: { mode: 'all', plans: [], organizationIds: [] }, window: { enabled: false }, keysEncrypted: encryptVendorKeys({ apiKey: 'mk' }), monthlyBudgetUsd: 100, hardCap: false, unitCostsUsd: {} };

  beforeEach(() => {
    jest.restoreAllMocks();
    resetVendorState();
    setVendorDbReadyForTests(true);
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(lean([cfg]) as never);
    jest.spyOn(VendorUsageModel, 'aggregate').mockResolvedValue([] as never);
    jest.spyOn(VendorUsageModel, 'find').mockReturnValue(lean([]) as never);
    jest.spyOn(VendorUsageModel, 'updateOne').mockResolvedValue({} as never);
    jest.spyOn(orgLimit, 'planFor').mockResolvedValue('business');
  });
  afterAll(() => setVendorDbReadyForTests(null));

  it('is unavailable while Modash is off', async () => {
    (VendorConfigModel.find as jest.Mock).mockReturnValue(lean([{ ...cfg, enabled: false }]));
    expect(await new DiscoveryService().status('org1')).toMatchObject({ available: false });
    await expect(new DiscoveryService().search('org1', { network: 'instagram' })).rejects.toThrow(/temporarily unavailable/);
  });

  it('charges a search once and serves the same search from the cache', async () => {
    global.fetch = jest.fn().mockResolvedValue(res({ total: 1, lookalikes: [{ userId: '9', profile: { username: 'z', followers: 1 } }] })) as never;
    const svc = new DiscoveryService();
    const first = await svc.search('org1', { network: 'youtube', keywords: 'Cricket', page: 1 });
    const second = await svc.search('org1', { network: 'youtube', keywords: 'cricket ', page: 1 });
    expect(first.cached).toBe(false);
    expect(second.cached).toBe(true);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    const inc = (VendorUsageModel.updateOne as jest.Mock).mock.calls[0][1].$inc;
    expect(inc).toMatchObject({ 'units.search': 1, 'units.search_result': 1 });
  });

  it('blocks searches past the plan allowance', async () => {
    (VendorUsageModel.find as jest.Mock).mockReturnValue(lean([{ units: { search: 50 } }]));
    global.fetch = jest.fn() as never;
    await expect(new DiscoveryService().search('org1', { network: 'instagram', keywords: 'new words' })).rejects.toThrow(/50 Modash searches/);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('adds a creator once, from a cached report, and records the outcome', async () => {
    jest.spyOn(CreatorProfileCacheModel, 'findOne').mockReturnValue(lean({ profile: mapModashReport('instagram', '173560420', report) }) as never);
    const find = jest.spyOn(InfluencerModel, 'findOne').mockResolvedValue(null as never);
    const create = jest.spyOn(InfluencerModel, 'create').mockImplementation((async (doc: any) => ({ _id: 'inf1', ...doc })) as never);
    global.fetch = jest.fn() as never;
    const out = await new DiscoveryService().add('org1', 'ws1', 'u1', 'instagram', '173560420');
    expect(out.created).toBe(true);
    expect(global.fetch).not.toHaveBeenCalled();
    expect((create.mock.calls[0] as any)[0]).toMatchObject({
      name: 'Ravi Eats',
      country: 'IN',
      handles: [{ provider: 'instagram', handle: 'ravi.eats', followers: 120000 }],
      discovery: { provider: 'modash', externalId: '173560420', credibility: 0.82 },
    });
    expect((VendorUsageModel.updateOne as jest.Mock).mock.calls.at(-1)[1].$inc).toEqual({ 'outcomes.creator_added': 1 });
    find.mockResolvedValue({ _id: 'inf1' } as never);
    expect((await new DiscoveryService().add('org1', 'ws1', 'u1', 'instagram', '173560420')).created).toBe(false);
  });
});
