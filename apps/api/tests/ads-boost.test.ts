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
