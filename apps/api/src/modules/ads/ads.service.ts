import { AdAccountModel, type IAdAccountDocument } from '@voxera/db/models/ad-account.model';
import { AdCampaignModel, type IAdCampaignDocument } from '@voxera/db/models/ad-campaign.model';
import { PublicationModel } from '@voxera/db/models/publication.model';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { notifyWorkspaceMembers } from '../notifications/workspace-notify';
import { encryptionService } from '../../common/services/encryption.service';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { NotFoundError } from '../../common/errors/not-found-error';
import { config } from '../../config/index';
import type { EncryptedField } from '@voxera/types';

const ADS_PROVIDERS = ['youtube', 'facebook', 'instagram', 'tiktok', 'linkedin', 'x', 'pinterest'] as const;

function presentAccount(account: { _id: { toString(): string }; provider: string; externalAccountId: string; approvalThreshold?: number }) {
  return {
    id: account._id.toString(),
    provider: account.provider,
    externalAccountId: account.externalAccountId,
    approvalThreshold: account.approvalThreshold || 0,
  };
}

function presentCampaign(campaign: IAdCampaignDocument) {
  return {
    id: campaign._id.toString(),
    adAccountId: campaign.adAccountId,
    provider: campaign.provider,
    name: campaign.name,
    dailyBudget: campaign.dailyBudget,
    sourceId: campaign.sourceId,
    objective: campaign.objective,
    country: campaign.country,
    audienceId: campaign.audienceId,
    pixelId: campaign.pixelId,
    status: campaign.status,
    networkCampaignId: campaign.networkCampaignId,
    networkGroupId: campaign.networkGroupId,
    networkAdId: campaign.networkAdId,
    note: campaign.note,
    publicationId: campaign.publicationId || null,
    endsAt: campaign.endsAt || null,
    totalBudget: campaign.totalBudget ?? null,
    approval: campaign.approval || { required: false, approvedBy: null, approvedAt: null },
    needsApproval: Boolean(campaign.approval?.required && !campaign.approval?.approvedAt),
    results: campaign.results ? withRates(campaign.results) : null,
  };
}

/** Click-through rate (%) and cost per click from raw numbers. */
export function withRates(r: { impressions: number; clicks: number; spend: number; reach?: number | null; syncedAt?: Date | null; error?: string | null }) {
  return {
    impressions: r.impressions || 0,
    clicks: r.clicks || 0,
    spend: Math.round((r.spend || 0) * 100) / 100,
    reach: r.reach ?? null,
    ctr: r.impressions ? Math.round((r.clicks / r.impressions) * 10_000) / 100 : 0,
    cpc: r.clicks ? Math.round((r.spend / r.clicks) * 100) / 100 : null,
    syncedAt: r.syncedAt || null,
    error: r.error || null,
  };
}

/** Days a boost runs for budgeting; open-ended campaigns are counted as a month. */
export function boostTotal(dailyBudget: number, days: number | null) {
  return Math.round(dailyBudget * (days && days > 0 ? days : 30) * 100) / 100;
}

function decryptToken(stored: string) {
  const field = JSON.parse(stored) as EncryptedField;
  return encryptionService.decrypt(field);
}

async function readJson(response: Response) {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { message: text.slice(0, 300) };
  }
}

export class AdsService {
  async listAccounts(organizationId: string, workspaceId: string) {
    const rows = await AdAccountModel.find({
      organizationId,
      ...(workspaceId ? { workspaceId } : {}),
      deletedAt: null,
    }).sort({ createdAt: -1 });
    return rows.map(presentAccount);
  }

  async saveAccount(
    organizationId: string,
    workspaceId: string,
    userId: string,
    input: { provider: string; externalAccountId: string; accessToken: string }
  ) {
    if (!workspaceId) throw new BadRequestError('Workspace context is required');
    const provider = input.provider.toLowerCase();
    if (provider === 'threads') {
      throw new BadRequestError('Threads does not accept an ad from a normal app.');
    }
    if (!ADS_PROVIDERS.includes(provider as (typeof ADS_PROVIDERS)[number])) {
      throw new BadRequestError('This network does not accept an ads account here.');
    }
    const externalAccountId = input.externalAccountId.trim();
    const accessToken = input.accessToken.trim();
    if (!externalAccountId || accessToken.length < 8) {
      throw new BadRequestError('An ads account needs an account id and an access token.');
    }
    const account = await AdAccountModel.create({
      organizationId,
      workspaceId,
      provider,
      externalAccountId,
      credentialsEncrypted: JSON.stringify(encryptionService.encrypt(accessToken)),
      createdBy: userId,
    });
    return presentAccount(account);
  }

  async removeAccount(organizationId: string, workspaceId: string, accountId: string) {
    const account = await AdAccountModel.findOneAndUpdate(
      { _id: accountId, organizationId, ...(workspaceId ? { workspaceId } : {}), deletedAt: null },
      { $set: { deletedAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!account) throw new NotFoundError('Ads account not found');
    return { success: true };
  }

  async listCampaigns(organizationId: string, workspaceId: string, sourceId?: string) {
    const rows = await AdCampaignModel.find({
      organizationId,
      ...(workspaceId ? { workspaceId } : {}),
      ...(sourceId ? { sourceId } : {}),
      deletedAt: null,
    }).sort({ createdAt: -1 });
    return rows.map(presentCampaign);
  }

  async createCampaign(
    organizationId: string,
    workspaceId: string,
    userId: string,
    input: {
      adAccountId: string;
      name: string;
      dailyBudget: number;
      sourceId: string;
      objective?: string;
      country?: string;
      audienceId?: string;
      pixelId?: string;
      endsAt?: Date;
      ageMin?: number;
      ageMax?: number;
      seniorities?: number[];
    }
  ) {
    if (!workspaceId) throw new BadRequestError('Workspace context is required');
    const name = input.name.trim();
    const sourceId = input.sourceId.trim();
    const dailyBudget = Number(input.dailyBudget);
    if (!name || !sourceId || !Number.isFinite(dailyBudget) || dailyBudget <= 0) {
      throw new BadRequestError('A campaign needs a name, a video or post, and a daily budget.');
    }
    const account = await AdAccountModel.findOne({
      _id: input.adAccountId,
      organizationId,
      workspaceId,
      deletedAt: null,
    });
    if (!account) throw new NotFoundError('Ads account not found');
    const token = decryptToken(account.credentialsEncrypted);
    const extra = {
      objective: (input.objective || '').trim() || null,
      country: (input.country || '').trim().toUpperCase() || null,
      audienceId: (input.audienceId || '').trim() || null,
      pixelId: (input.pixelId || '').trim() || null,
    };
    const result = await createPausedCampaign(account.provider, account.externalAccountId, token, {
      name,
      dailyBudget,
      sourceId,
      ...extra,
      endsAt: input.endsAt || null,
      ageMin: input.ageMin || null,
      ageMax: input.ageMax || null,
      seniorities: input.seniorities || null,
    });
    const campaign = await AdCampaignModel.create({
      organizationId,
      workspaceId,
      adAccountId: account._id.toString(),
      provider: account.provider,
      name,
      dailyBudget,
      sourceId,
      ...extra,
      status: result.ok ? 'paused' : 'refused',
      networkCampaignId: result.networkCampaignId,
      networkGroupId: result.networkGroupId,
      networkAdId: result.networkAdId,
      note: result.note,
      createdBy: userId,
    });
    return presentCampaign(campaign);
  }

  async enableCampaign(organizationId: string, workspaceId: string, campaignId: string) {
    const campaign = await AdCampaignModel.findOne({
      _id: campaignId,
      organizationId,
      ...(workspaceId ? { workspaceId } : {}),
      deletedAt: null,
    });
    if (!campaign) throw new NotFoundError('Campaign not found');
    if (campaign.status !== 'paused' || !campaign.networkCampaignId || !campaign.networkAdId) {
      return presentCampaign(campaign);
    }
    if (campaign.approval?.required && !campaign.approval.approvedAt) {
      throw new BadRequestError('This boost is above the spend limit and needs approval before it can run.');
    }
    const account = await AdAccountModel.findOne({ _id: campaign.adAccountId, deletedAt: null });
    if (!account) {
      campaign.note = 'The ads account is no longer saved.';
      await campaign.save();
      return presentCampaign(campaign);
    }
    const token = decryptToken(account.credentialsEncrypted);
    const result = await enableNetworkCampaign(
      account.provider,
      account.externalAccountId,
      token,
      campaign.networkCampaignId,
      campaign.networkGroupId,
      campaign.networkAdId
    );
    if (result.ok) {
      campaign.status = 'on';
      campaign.note = result.note;
    } else {
      campaign.note = result.note;
    }
    await campaign.save();
    return presentCampaign(campaign);
  }

  /**
   * Boost a published Facebook or Instagram post: creates a paused campaign with an end date.
   * Above the ad account's spend limit, it waits for approval by someone else.
   */
  async boostPublication(
    organizationId: string,
    workspaceId: string,
    userId: string,
    input: { publicationId: string; adAccountId: string; dailyBudget: number; days: number; country: string; ageMin?: number; ageMax?: number; seniorities?: number[] }
  ) {
    const publication = await PublicationModel.findOne({ _id: input.publicationId, organizationId, workspaceId }).lean();
    if (!publication) throw new NotFoundError('Post not found');
    if (publication.status !== 'published' || !publication.providerPublicationId) throw new BadRequestError('Only published posts can be boosted.');
    const account = await AdAccountModel.findOne({ _id: input.adAccountId, organizationId, workspaceId, deletedAt: null });
    if (!account) throw new NotFoundError('Ads account not found');
    const social = await SocialProviderAccountModel.findById(publication.socialProviderAccountId).select('provider providerAccountType').lean();
    const postProvider = social?.provider || '';
    const isMeta = ['facebook', 'instagram'].includes(postProvider) && ['facebook', 'instagram'].includes(account.provider);
    const isLinkedIn = postProvider === 'linkedin' && account.provider === 'linkedin';
    if (!isMeta && !isLinkedIn) {
      throw new BadRequestError('Boost supports Facebook and Instagram posts with a Meta ads account, and LinkedIn Page posts with a LinkedIn ads account.');
    }
    if (isLinkedIn && !String(social?.providerAccountType || '').includes('organization')) {
      throw new BadRequestError('LinkedIn only sponsors Company Page posts. Boost a post from a connected Page.');
    }
    const days = Math.min(Math.max(Math.round(input.days), 1), 90);
    const endsAt = new Date(Date.now() + days * 86_400_000);
    const total = boostTotal(input.dailyBudget, days);
    const text = String((publication as { content?: { text?: string } }).content?.text || 'post').replace(/\s+/g, ' ').slice(0, 40);
    const campaign = await this.createCampaign(organizationId, workspaceId, userId, {
      adAccountId: input.adAccountId,
      name: `Boost: ${text}`,
      dailyBudget: input.dailyBudget,
      sourceId: publication.providerPublicationId,
      country: input.country,
      // Same objective/optimisation pair as Promote (awareness + reach), which Meta accepts together.
      objective: isLinkedIn ? 'BRAND_AWARENESS' : 'OUTCOME_AWARENESS',
      endsAt,
      ageMin: isLinkedIn ? undefined : input.ageMin,
      ageMax: isLinkedIn ? undefined : input.ageMax,
      seniorities: isLinkedIn ? input.seniorities : undefined,
    });
    const needsApproval = (account.approvalThreshold || 0) > 0 && total > account.approvalThreshold;
    await AdCampaignModel.updateOne({ _id: campaign.id }, { publicationId: input.publicationId, endsAt, totalBudget: total, approval: { required: needsApproval, approvedBy: null, approvedAt: null } });
    if (needsApproval) {
      await notifyWorkspaceMembers({
        organizationId,
        workspaceId,
        category: 'approval',
        title: 'Boost needs approval',
        message: `${campaign.name}: ${total} total over ${days} days is above the ${account.approvalThreshold} limit.`,
        deepLink: '/ads',
      }).catch(() => undefined);
    }
    const saved = await AdCampaignModel.findById(campaign.id);
    return presentCampaign(saved!);
  }

  /** Approve an over-limit boost. The person who created it can't approve it themselves. */
  async approveCampaign(organizationId: string, workspaceId: string, userId: string, campaignId: string) {
    const campaign = await AdCampaignModel.findOne({ _id: campaignId, organizationId, workspaceId, deletedAt: null });
    if (!campaign) throw new NotFoundError('Campaign not found');
    if (!campaign.approval?.required) throw new BadRequestError('This campaign doesn’t need approval.');
    if (campaign.approval.approvedAt) return presentCampaign(campaign);
    if (campaign.createdBy === userId) throw new BadRequestError('Someone other than the person who created this boost has to approve it.');
    campaign.approval = { required: true, approvedBy: userId, approvedAt: new Date() };
    campaign.markModified('approval');
    await campaign.save();
    return presentCampaign(campaign);
  }

  async setApprovalThreshold(organizationId: string, workspaceId: string, accountId: string, threshold: number) {
    const account = await AdAccountModel.findOneAndUpdate({ _id: accountId, organizationId, workspaceId, deletedAt: null }, { approvalThreshold: Math.max(0, threshold) }, { returnDocument: 'after' });
    if (!account) throw new NotFoundError('Ads account not found');
    return { id: String(account._id), approvalThreshold: account.approvalThreshold };
  }

  async pauseCampaign(organizationId: string, workspaceId: string, campaignId: string) {
    const campaign = await AdCampaignModel.findOne({
      _id: campaignId,
      organizationId,
      ...(workspaceId ? { workspaceId } : {}),
      deletedAt: null,
    });
    if (!campaign) throw new NotFoundError('Campaign not found');
    if (campaign.status !== 'on' || !campaign.networkCampaignId || !campaign.networkAdId) {
      return presentCampaign(campaign);
    }
    const account = await AdAccountModel.findOne({ _id: campaign.adAccountId, deletedAt: null });
    if (!account) {
      campaign.note = 'The ads account is no longer saved.';
      await campaign.save();
      return presentCampaign(campaign);
    }
    const token = decryptToken(account.credentialsEncrypted);
    const result = await pauseNetworkCampaign(
      account.provider,
      account.externalAccountId,
      token,
      campaign.networkCampaignId,
      campaign.networkGroupId,
      campaign.networkAdId
    );
    if (result.ok) {
      campaign.status = 'paused';
      campaign.note = result.note;
    } else {
      campaign.note = result.note;
    }
    await campaign.save();
    return presentCampaign(campaign);
  }

  async getInsights(organizationId: string, workspaceId: string, campaignId: string) {
    const campaign = await AdCampaignModel.findOne({
      _id: campaignId,
      organizationId,
      ...(workspaceId ? { workspaceId } : {}),
      deletedAt: null,
    });
    if (!campaign) throw new NotFoundError('Campaign not found');
    if (!campaign.networkCampaignId) {
      return { insights: null, note: campaign.note || 'This campaign has no network id yet.' };
    }
    const account = await AdAccountModel.findOne({ _id: campaign.adAccountId, deletedAt: null });
    if (!account) {
      return { insights: null, note: 'The ads account is no longer saved.' };
    }
    const token = decryptToken(account.credentialsEncrypted);
    const insights = await fetchCampaignInsights(account.provider, account.externalAccountId, token, campaign.networkCampaignId);
    await storeResults(campaign, insights);
    return insights;
  }

  /**
   * Refresh numbers for campaigns that are running or ended recently. Called by the worker
   * every 6 hours; one failing account doesn't stop the rest.
   */
  async syncAllInsights(limit = 500) {
    const since = new Date(Date.now() - 30 * 86_400_000);
    const campaigns = await AdCampaignModel.find({
      deletedAt: null,
      networkCampaignId: { $ne: null },
      $or: [{ status: 'on' }, { updatedAt: { $gte: since } }, { endsAt: { $gte: since } }],
    })
      .sort({ 'results.syncedAt': 1 })
      .limit(limit);
    const accounts = new Map<string, IAdAccountDocument | null>();
    let synced = 0;
    let failed = 0;
    for (const campaign of campaigns) {
      if (!accounts.has(campaign.adAccountId)) accounts.set(campaign.adAccountId, await AdAccountModel.findOne({ _id: campaign.adAccountId, deletedAt: null }));
      const account = accounts.get(campaign.adAccountId);
      if (!account) continue;
      try {
        const insights = await fetchCampaignInsights(account.provider, account.externalAccountId, decryptToken(account.credentialsEncrypted), campaign.networkCampaignId!);
        await storeResults(campaign, insights);
        if (insights.insights) synced++;
        else failed++;
      } catch {
        failed++;
      }
    }
    return { checked: campaigns.length, synced, failed };
  }

  /** Spend and results across the workspace, per network and per campaign, from the stored numbers. */
  async summary(organizationId: string, workspaceId: string) {
    const [campaigns, accounts] = await Promise.all([
      AdCampaignModel.find({ organizationId, workspaceId, deletedAt: null }).sort({ createdAt: -1 }).limit(500),
      AdAccountModel.find({ organizationId, workspaceId, deletedAt: null }).lean(),
    ]);
    const empty = () => ({ impressions: 0, clicks: 0, spend: 0 });
    const totals = empty();
    const byProvider = new Map<string, ReturnType<typeof empty> & { campaigns: number }>();
    const byAccount = new Map<string, number>();
    for (const c of campaigns) {
      const r = c.results;
      const p = byProvider.get(c.provider) || { ...empty(), campaigns: 0 };
      p.campaigns++;
      if (r) {
        for (const k of ['impressions', 'clicks', 'spend'] as const) {
          totals[k] += r[k] || 0;
          p[k] += r[k] || 0;
        }
        byAccount.set(c.adAccountId, (byAccount.get(c.adAccountId) || 0) + (r.spend || 0));
      }
      byProvider.set(c.provider, p);
    }
    const lastSyncedAt = campaigns.reduce<Date | null>((max, c) => (c.results?.syncedAt && (!max || c.results.syncedAt > max) ? c.results.syncedAt : max), null);
    return {
      totals: withRates(totals),
      lastSyncedAt,
      byProvider: [...byProvider.entries()].map(([provider, v]) => ({ provider, campaigns: v.campaigns, ...withRates(v) })),
      accounts: accounts.map((a) => ({
        id: String(a._id),
        provider: a.provider,
        externalAccountId: a.externalAccountId,
        spend: Math.round((byAccount.get(String(a._id)) || 0) * 100) / 100,
        approvalThreshold: a.approvalThreshold || 0,
      })),
      pendingApprovals: campaigns.filter((c) => c.approval?.required && !c.approval?.approvedAt).length,
      campaigns: campaigns
        .map(presentCampaign)
        .sort((a, b) => (b.results?.spend || 0) - (a.results?.spend || 0))
        .slice(0, 100),
    };
  }
}

async function storeResults(campaign: IAdCampaignDocument, insights: { insights: Record<string, number> | null; note: string | null }) {
  const previous = campaign.results;
  const next = insights.insights
    ? {
        impressions: insights.insights.impressions || 0,
        clicks: insights.insights.clicks || 0,
        spend: insights.insights.spend || 0,
        reach: insights.insights.reach ?? null,
        syncedAt: new Date(),
        error: null,
      }
    : {
        // Keep the last good numbers and record why this refresh failed.
        impressions: previous?.impressions || 0,
        clicks: previous?.clicks || 0,
        spend: previous?.spend || 0,
        reach: previous?.reach ?? null,
        syncedAt: previous?.syncedAt || null,
        error: insights.note || 'The network did not return insights.',
      };
  await AdCampaignModel.updateOne({ _id: campaign._id }, { $set: { results: next } });
  campaign.results = next;
}

type CampaignCreateInput = {
  name: string;
  dailyBudget: number;
  sourceId: string;
  endsAt?: Date | null;
  ageMin?: number | null;
  ageMax?: number | null;
  objective?: string | null;
  country?: string | null;
  audienceId?: string | null;
  pixelId?: string | null;
  /** LinkedIn seniority ids (1–10). */
  seniorities?: number[] | null;
};

async function createPausedCampaign(
  provider: string,
  accountId: string,
  token: string,
  input: CampaignCreateInput
): Promise<{
  ok: boolean;
  networkCampaignId: string | null;
  networkGroupId: string | null;
  networkAdId: string | null;
  note: string;
}> {
  try {
    if (provider === 'youtube') return await createYoutubeCampaign(accountId, token, input);
    if (provider === 'facebook' || provider === 'instagram') {
      return await createMetaCampaign(provider, accountId, token, input);
    }
    if (provider === 'tiktok') return await createTikTokCampaign(accountId, token, input);
    if (provider === 'linkedin') return await createLinkedInCampaign(accountId, token, input);
    if (provider === 'x') return await createXCampaign(accountId, token, input);
    if (provider === 'pinterest') return await createPinterestCampaign(accountId, token, input);
    return refused('Threads does not accept an ad from a normal app.');
  } catch (error) {
    return refused(error instanceof Error ? error.message : 'The network did not accept the campaign.');
  }
}

async function enableNetworkCampaign(
  provider: string,
  accountId: string,
  token: string,
  networkCampaignId: string,
  networkGroupId: string | null,
  networkAdId: string
) {
  try {
    if (provider === 'youtube') return await enableYoutube(accountId, token, networkCampaignId, networkGroupId, networkAdId);
    if (provider === 'facebook' || provider === 'instagram') {
      return await enableMeta(token, networkCampaignId, networkGroupId, networkAdId);
    }
    if (provider === 'tiktok') return await enableTikTok(accountId, token, networkCampaignId, networkGroupId, networkAdId);
    if (provider === 'linkedin') return await enableLinkedIn(accountId, token, networkCampaignId, networkAdId, networkGroupId);
    if (provider === 'x') return await enableX(accountId, token, networkCampaignId, networkGroupId, networkAdId);
    if (provider === 'pinterest') {
      return await enablePinterest(accountId, token, networkCampaignId, networkGroupId, networkAdId);
    }
    return { ok: false, note: 'Threads does not accept an ad from a normal app.' };
  } catch (error) {
    return { ok: false, note: error instanceof Error ? error.message : 'The network left the campaign paused.' };
  }
}

async function pauseNetworkCampaign(
  provider: string,
  accountId: string,
  token: string,
  networkCampaignId: string,
  networkGroupId: string | null,
  networkAdId: string
) {
  try {
    if (provider === 'youtube') {
      const adGroup = networkGroupId || youtubeAdGroupResource(networkAdId);
      const campaign = await googleAdsStatus(accountId, token, networkCampaignId, 'PAUSED');
      if (adGroup) await googleAdsStatus(accountId, token, adGroup, 'PAUSED').catch(() => undefined);
      await googleAdsStatus(accountId, token, networkAdId, 'PAUSED').catch(() => undefined);
      return campaign.ok
        ? { ok: true, note: 'The campaign is paused.' }
        : { ok: false, note: campaign.note };
    }
    if (provider === 'facebook' || provider === 'instagram') {
      const campaign = await metaStatus(token, networkCampaignId, 'PAUSED');
      if (networkGroupId) await metaStatus(token, networkGroupId, 'PAUSED').catch(() => undefined);
      await metaStatus(token, networkAdId, 'PAUSED').catch(() => undefined);
      return campaign.ok
        ? { ok: true, note: 'The campaign is paused.' }
        : { ok: false, note: campaign.note };
    }
    if (provider === 'tiktok') {
      const campaign = await tiktokStatus(accountId, token, 'campaign', networkCampaignId, 'DISABLE');
      if (networkGroupId) {
        await tiktokStatus(accountId, token, 'adgroup', networkGroupId, 'DISABLE').catch(() => undefined);
      }
      await tiktokStatus(accountId, token, 'ad', networkAdId, 'DISABLE').catch(() => undefined);
      return campaign.ok
        ? { ok: true, note: 'The campaign is paused.' }
        : { ok: false, note: campaign.note };
    }
    if (provider === 'linkedin') {
      const campaign = await linkedInStatus(token, `adAccounts/${accountId}/adCampaigns/${networkCampaignId}`, 'PAUSED');
      await linkedInStatus(
        token,
        `adAccounts/${accountId}/creatives/${encodeURIComponent(networkAdId)}`,
        'PAUSED'
      ).catch(() => undefined);
      return campaign.ok
        ? { ok: true, note: 'The campaign is paused.' }
        : { ok: false, note: campaign.note };
    }
    if (provider === 'x') {
      const campaign = await xStatus(accountId, token, `campaigns/${networkCampaignId}`, 'PAUSED');
      if (networkGroupId) {
        await xStatus(accountId, token, `line_items/${networkGroupId}`, 'PAUSED').catch(() => undefined);
      }
      await xStatus(accountId, token, `promoted_tweets/${networkAdId}`, 'PAUSED').catch(() => undefined);
      return campaign.ok
        ? { ok: true, note: 'The campaign is paused.' }
        : { ok: false, note: campaign.note };
    }
    if (provider === 'pinterest') {
      const campaign = await pinterestStatus(accountId, token, 'campaigns', networkCampaignId, 'PAUSED');
      if (networkGroupId) {
        await pinterestStatus(accountId, token, 'ad_groups', networkGroupId, 'PAUSED').catch(() => undefined);
      }
      await pinterestStatus(accountId, token, 'ads', networkAdId, 'PAUSED').catch(() => undefined);
      return campaign.ok
        ? { ok: true, note: 'The campaign is paused.' }
        : { ok: false, note: campaign.note };
    }
    return { ok: false, note: 'Threads does not accept an ad from a normal app.' };
  } catch (error) {
    return { ok: false, note: error instanceof Error ? error.message : 'The network left the campaign on.' };
  }
}

function refused(note: string) {
  return { ok: false, networkCampaignId: null, networkGroupId: null, networkAdId: null, note };
}

function paused(networkCampaignId: string, networkAdId: string, note: string, networkGroupId: string | null) {
  return { ok: true, networkCampaignId, networkGroupId, networkAdId, note };
}

async function enableInOrder(
  steps: Array<{ enable: () => Promise<{ ok: boolean; note: string }>; pause: () => Promise<unknown> }>,
  pauseCampaign: () => Promise<unknown>
) {
  const undo: Array<() => Promise<unknown>> = [];
  for (const step of steps) {
    const result = await step.enable();
    if (!result.ok) {
      for (const pause of [...undo].reverse()) await pause().catch(() => undefined);
      await pauseCampaign().catch(() => undefined);
      return { ok: false, note: result.note };
    }
    undo.push(step.pause);
  }
  return { ok: true, note: 'The campaign is on.' };
}

async function createYoutubeCampaign(
  customerId: string,
  token: string,
  input: { name: string; dailyBudget: number; sourceId: string }
) {
  const developerToken = config.ai.googleAdsDeveloperToken;
  if (!developerToken) {
    return refused('YouTube did not accept the campaign from this app.');
  }
  const customer = customerId.replace(/-/g, '');
  const headers = {
    Authorization: `Bearer ${token}`,
    'developer-token': developerToken,
    'Content-Type': 'application/json',
  };
  const budgetResponse = await fetch(
    `https://googleads.googleapis.com/v18/customers/${customer}/campaignBudgets:mutate`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        operations: [
          {
            create: {
              name: `${input.name} budget`,
              amountMicros: String(Math.round(input.dailyBudget * 1_000_000)),
              deliveryMethod: 'STANDARD',
              explicitlyShared: false,
            },
          },
        ],
      }),
    }
  );
  const budgetBody = await readJson(budgetResponse);
  const budget = budgetBody.results?.[0]?.resourceName;
  if (!budgetResponse.ok || !budget) {
    return refused(budgetBody.error?.message || 'YouTube did not accept the campaign from this app.');
  }
  const campaignResponse = await fetch(`https://googleads.googleapis.com/v18/customers/${customer}/campaigns:mutate`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      operations: [
        {
          create: {
            name: input.name,
            status: 'PAUSED',
            advertisingChannelType: 'VIDEO',
            campaignBudget: budget,
            biddingStrategyType: 'MANUAL_CPV',
            manualCpv: {},
          },
        },
      ],
    }),
  });
  const campaignBody = await readJson(campaignResponse);
  const campaign = campaignBody.results?.[0]?.resourceName as string | undefined;
  if (!campaignResponse.ok || !campaign) {
    return refused(campaignBody.error?.message || 'YouTube did not accept the campaign from this app.');
  }
  const assetResponse = await fetch(`https://googleads.googleapis.com/v18/customers/${customer}/assets:mutate`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      operations: [{ create: { name: input.name, youtubeVideoAsset: { youtubeVideoId: input.sourceId } } }],
    }),
  });
  const assetBody = await readJson(assetResponse);
  const asset = assetBody.results?.[0]?.resourceName;
  if (!assetResponse.ok || !asset) {
    return refused(assetBody.error?.message || 'YouTube did not accept the video on this campaign.');
  }
  const groupResponse = await fetch(`https://googleads.googleapis.com/v18/customers/${customer}/adGroups:mutate`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      operations: [
        {
          create: {
            name: input.name,
            campaign,
            status: 'PAUSED',
            type: 'VIDEO_TRUE_VIEW_IN_STREAM',
            cpvBidMicros: '10000',
          },
        },
      ],
    }),
  });
  const groupBody = await readJson(groupResponse);
  const adGroup = groupBody.results?.[0]?.resourceName;
  if (!groupResponse.ok || !adGroup) {
    return refused(groupBody.error?.message || 'YouTube did not accept the campaign from this app.');
  }
  const adResponse = await fetch(`https://googleads.googleapis.com/v18/customers/${customer}/adGroupAds:mutate`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      operations: [
        {
          create: {
            adGroup,
            status: 'PAUSED',
            ad: { name: input.name, videoAd: { video: { asset } } },
          },
        },
      ],
    }),
  });
  const adBody = await readJson(adResponse);
  const adId = adBody.results?.[0]?.resourceName as string | undefined;
  if (!adResponse.ok || !adId || !adGroup) {
    return refused(adBody.error?.message || 'YouTube did not accept the video on this campaign.');
  }
  return paused(campaign, adId, 'The campaign is paused and is not spending.', adGroup);
}

function youtubeAdGroupResource(adResource: string) {
  const match = adResource.match(/^(customers\/\d+)\/adGroupAds\/(\d+)~/);
  return match ? `${match[1]}/adGroups/${match[2]}` : null;
}

async function googleAdsStatus(customerId: string, token: string, resourceName: string, status: 'ENABLED' | 'PAUSED') {
  const developerToken = config.ai.googleAdsDeveloperToken;
  if (!developerToken) return { ok: false, note: 'YouTube did not accept the campaign from this app.' };
  const customer = customerId.replace(/-/g, '');
  const collection = resourceName.includes('/adGroupAds/')
    ? 'adGroupAds'
    : resourceName.includes('/adGroups/')
      ? 'adGroups'
      : 'campaigns';
  const response = await fetch(`https://googleads.googleapis.com/v18/customers/${customer}/${collection}:mutate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'developer-token': developerToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      operations: [{ update: { resourceName, status }, updateMask: 'status' }],
    }),
  });
  const body = await readJson(response);
  if (!response.ok) return { ok: false, note: body.error?.message || 'YouTube left the campaign paused.' };
  return { ok: true, note: 'The campaign is on.' };
}

async function enableYoutube(
  customerId: string,
  token: string,
  campaignId: string,
  groupId: string | null,
  adId: string
) {
  const adGroup = groupId || youtubeAdGroupResource(adId);
  if (!adGroup) {
    return { ok: false, note: 'YouTube did not return the ad group, so the campaign stayed paused.' };
  }
  const pause = (resourceName: string) => googleAdsStatus(customerId, token, resourceName, 'PAUSED');
  return enableInOrder(
    [
      {
        enable: () => googleAdsStatus(customerId, token, adGroup, 'ENABLED'),
        pause: () => pause(adGroup),
      },
      {
        enable: () => googleAdsStatus(customerId, token, adId, 'ENABLED'),
        pause: () => pause(adId),
      },
      {
        enable: () => googleAdsStatus(customerId, token, campaignId, 'ENABLED'),
        pause: () => pause(campaignId),
      },
    ],
    () => pause(campaignId)
  );
}

async function metaStatus(token: string, id: string, status: 'ACTIVE' | 'PAUSED') {
  const response = await fetch(`https://graph.facebook.com/v21.0/${id}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  const body = await readJson(response);
  if (!response.ok) return { ok: false, note: body.error?.message || 'Meta left the campaign paused.' };
  return { ok: true, note: 'The campaign is on.' };
}

async function createMetaCampaign(
  provider: string,
  accountId: string,
  token: string,
  input: CampaignCreateInput
) {
  const act = accountId.startsWith('act_') ? accountId : `act_${accountId}`;
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const campaignResponse = await fetch(`https://graph.facebook.com/v21.0/${act}/campaigns`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: input.name,
      objective: input.objective || 'OUTCOME_AWARENESS',
      status: 'PAUSED',
      special_ad_categories: [],
      daily_budget: Math.round(input.dailyBudget * 100),
      bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
    }),
  });
  const campaignBody = await readJson(campaignResponse);
  if (!campaignResponse.ok || !campaignBody.id) {
    return refused(campaignBody.error?.message || 'Meta did not accept the campaign.');
  }
  const adSetResponse = await fetch(`https://graph.facebook.com/v21.0/${act}/adsets`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: input.name,
      campaign_id: campaignBody.id,
      billing_event: 'IMPRESSIONS',
      optimization_goal: 'REACH',
      status: 'PAUSED',
      ...(input.endsAt ? { end_time: input.endsAt.toISOString() } : {}),
      targeting: {
        geo_locations: { countries: [input.country || 'US'] },
        ...(input.ageMin ? { age_min: input.ageMin } : {}),
        ...(input.ageMax ? { age_max: input.ageMax } : {}),
        ...(input.audienceId ? { custom_audiences: [{ id: input.audienceId }] } : {}),
      },
      ...(input.pixelId ? { promoted_object: { pixel_id: input.pixelId } } : {}),
    }),
  });
  const adSetBody = await readJson(adSetResponse);
  if (!adSetResponse.ok || !adSetBody.id) {
    return refused(adSetBody.error?.message || 'Meta did not accept the post on this campaign.');
  }
  const creativeResponse = await fetch(`https://graph.facebook.com/v21.0/${act}/adcreatives`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: input.name,
      ...(provider === 'instagram'
        ? { source_instagram_media_id: input.sourceId }
        : { object_story_id: input.sourceId }),
    }),
  });
  const creativeBody = await readJson(creativeResponse);
  if (!creativeResponse.ok || !creativeBody.id) {
    return refused(creativeBody.error?.message || 'Meta did not accept the post on this campaign.');
  }
  const adResponse = await fetch(`https://graph.facebook.com/v21.0/${act}/ads`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: input.name,
      adset_id: adSetBody.id,
      creative: { creative_id: creativeBody.id },
      status: 'PAUSED',
    }),
  });
  const adBody = await readJson(adResponse);
  if (!adResponse.ok || !adBody.id) {
    return refused(adBody.error?.message || 'Meta did not accept the post on this campaign.');
  }
  return paused(String(campaignBody.id), String(adBody.id), 'The campaign is paused and is not spending.', String(adSetBody.id));
}

async function lookupMetaAdSet(token: string, adId: string) {
  const lookup = await fetch(`https://graph.facebook.com/v21.0/${adId}?fields=adset_id`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const lookupBody = await readJson(lookup);
  return lookupBody.adset_id ? String(lookupBody.adset_id) : null;
}

async function enableMeta(token: string, campaignId: string, groupId: string | null, adId: string) {
  const adSetId = groupId || (await lookupMetaAdSet(token, adId).catch(() => null));
  if (!adSetId) {
    return { ok: false, note: 'Meta did not return the ad set, so the campaign stayed paused.' };
  }
  const pause = (id: string) => metaStatus(token, id, 'PAUSED');
  return enableInOrder(
    [
      { enable: () => metaStatus(token, adSetId, 'ACTIVE'), pause: () => pause(adSetId) },
      { enable: () => metaStatus(token, adId, 'ACTIVE'), pause: () => pause(adId) },
      { enable: () => metaStatus(token, campaignId, 'ACTIVE'), pause: () => pause(campaignId) },
    ],
    () => pause(campaignId)
  );
}

function tiktokClock(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

async function tiktokStatus(
  advertiserId: string,
  token: string,
  kind: 'campaign' | 'adgroup' | 'ad',
  id: string,
  operationStatus: 'ENABLE' | 'DISABLE'
) {
  const field = kind === 'campaign' ? 'campaign_ids' : kind === 'adgroup' ? 'adgroup_ids' : 'ad_ids';
  const response = await fetch(`https://business-api.tiktok.com/open_api/v1.3/${kind}/status/update/`, {
    method: 'POST',
    headers: { 'Access-Token': token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      advertiser_id: advertiserId,
      [field]: [id],
      operation_status: operationStatus,
    }),
  });
  const body = await readJson(response);
  if (!response.ok || body.code) return { ok: false, note: body.message || 'TikTok left the campaign paused.' };
  return { ok: true, note: 'The campaign is on.' };
}

async function createTikTokCampaign(
  advertiserId: string,
  token: string,
  input: CampaignCreateInput
) {
  const headers = { 'Access-Token': token, 'Content-Type': 'application/json' };
  const campaignResponse = await fetch('https://business-api.tiktok.com/open_api/v1.3/campaign/create/', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      advertiser_id: advertiserId,
      campaign_name: input.name,
      objective_type: input.objective || 'REACH',
      budget_mode: 'BUDGET_MODE_DAY',
      budget: input.dailyBudget,
      operation_status: 'DISABLE',
    }),
  });
  const campaignBody = await readJson(campaignResponse);
  const campaignId = campaignBody.data?.campaign_id;
  if (!campaignResponse.ok || campaignBody.code || !campaignId) {
    return refused(campaignBody.message || 'TikTok did not accept the campaign.');
  }
  const groupResponse = await fetch('https://business-api.tiktok.com/open_api/v1.3/adgroup/create/', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      advertiser_id: advertiserId,
      campaign_id: campaignId,
      adgroup_name: input.name,
      promotion_type: 'WEBSITE_OR_DISPLAY',
      placement_type: 'PLACEMENT_TYPE_NORMAL',
      placements: ['PLACEMENT_TIKTOK'],
      budget_mode: 'BUDGET_MODE_INFINITE',
      schedule_type: 'SCHEDULE_FROM_NOW',
      schedule_start_time: tiktokClock(),
      optimization_goal: 'REACH',
      billing_event: 'CPM',
      location_ids: input.country ? [input.country] : ['6252001'],
      ...(input.audienceId ? { audience_ids: [input.audienceId] } : {}),
      ...(input.pixelId ? { pixel_id: input.pixelId } : {}),
      pacing: 'PACING_MODE_SMOOTH',
      operation_status: 'DISABLE',
    }),
  });
  const groupBody = await readJson(groupResponse);
  const adGroupId = groupBody.data?.adgroup_id;
  if (!groupResponse.ok || groupBody.code || !adGroupId) {
    return refused(groupBody.message || 'TikTok did not accept the post on this campaign.');
  }
  const adResponse = await fetch('https://business-api.tiktok.com/open_api/v1.3/ad/create/', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      advertiser_id: advertiserId,
      adgroup_id: adGroupId,
      creatives: [
        {
          ad_name: input.name,
          ad_format: 'SINGLE_VIDEO',
          tiktok_item_id: input.sourceId,
          identity_type: 'TT_USER',
          operation_status: 'DISABLE',
        },
      ],
    }),
  });
  const adBody = await readJson(adResponse);
  const adId = adBody.data?.ad_ids?.[0] || adBody.data?.creatives?.[0]?.ad_id;
  if (!adResponse.ok || adBody.code || !adId) {
    return refused(adBody.message || 'TikTok did not accept the post on this campaign.');
  }
  return paused(String(campaignId), String(adId), 'The campaign is paused and is not spending.', String(adGroupId));
}

async function lookupTikTokAdGroup(advertiserId: string, token: string, adId: string) {
  const params = new URLSearchParams({
    advertiser_id: advertiserId,
    filtering: JSON.stringify({ ad_ids: [adId] }),
  });
  const response = await fetch(`https://business-api.tiktok.com/open_api/v1.3/ad/get/?${params}`, {
    headers: { 'Access-Token': token },
  });
  const body = await readJson(response);
  const id = body.data?.list?.[0]?.adgroup_id;
  return id ? String(id) : null;
}

async function enableTikTok(
  advertiserId: string,
  token: string,
  campaignId: string,
  groupId: string | null,
  adId: string
) {
  const adGroupId = groupId || (await lookupTikTokAdGroup(advertiserId, token, adId).catch(() => null));
  if (!adGroupId) {
    return { ok: false, note: 'TikTok did not return the ad group, so the campaign stayed paused.' };
  }
  const pause = (kind: 'campaign' | 'adgroup' | 'ad', id: string) =>
    tiktokStatus(advertiserId, token, kind, id, 'DISABLE');
  return enableInOrder(
    [
      {
        enable: () => tiktokStatus(advertiserId, token, 'adgroup', adGroupId, 'ENABLE'),
        pause: () => pause('adgroup', adGroupId),
      },
      {
        enable: () => tiktokStatus(advertiserId, token, 'ad', adId, 'ENABLE'),
        pause: () => pause('ad', adId),
      },
      {
        enable: () => tiktokStatus(advertiserId, token, 'campaign', campaignId, 'ENABLE'),
        pause: () => pause('campaign', campaignId),
      },
    ],
    () => pause('campaign', campaignId)
  );
}

function linkedInHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'LinkedIn-Version': '202502',
    'X-Restli-Protocol-Version': '2.0.0',
  };
}

async function linkedInStatus(token: string, path: string, status: 'ACTIVE' | 'PAUSED') {
  const response = await fetch(`https://api.linkedin.com/rest/${path}`, {
    method: 'POST',
    headers: { ...linkedInHeaders(token), 'X-RestLi-Method': 'PARTIAL_UPDATE' },
    body: JSON.stringify({ patch: { $set: { intendedStatus: status, status } } }),
  });
  const body = await readJson(response);
  if (!response.ok) return { ok: false, note: body.message || 'LinkedIn left the campaign paused.' };
  return { ok: true, note: 'The campaign is on.' };
}

/** LinkedIn geo URNs for countries (Marketing API location targeting). */
export const LINKEDIN_COUNTRY_GEO: Record<string, string> = {
  US: '103644278',
  IN: '102713980',
  GB: '101165590',
  CA: '101174742',
  AU: '101452733',
  DE: '101282230',
  FR: '105015875',
  SG: '102454443',
  BR: '106057199',
  AE: '104305776',
  NL: '102890719',
  ES: '105646813',
};

/** Body for a Sponsored Content campaign that boosts an existing Page post. */
export function linkedInCampaignBody(
  accountId: string,
  groupId: string,
  currency: string,
  input: { name: string; dailyBudget: number; country?: string | null; endsAt?: Date | null; seniorities?: number[] | null },
  now = new Date()
) {
  const country = (input.country || 'US').toUpperCase();
  const geo = LINKEDIN_COUNTRY_GEO[country];
  if (!geo) throw new Error(`LinkedIn boosting supports these countries for now: ${Object.keys(LINKEDIN_COUNTRY_GEO).join(', ')}.`);
  const and: Array<Record<string, unknown>> = [{ or: { 'urn:li:adTargetingFacet:locations': [`urn:li:geo:${geo}`] } }];
  const seniorities = (input.seniorities || []).filter((n) => Number.isInteger(n) && n >= 1 && n <= 10);
  if (seniorities.length) and.push({ or: { 'urn:li:adTargetingFacet:seniorities': seniorities.map((n) => `urn:li:seniority:${n}`) } });
  return {
    account: `urn:li:sponsoredAccount:${accountId}`,
    campaignGroup: `urn:li:sponsoredCampaignGroup:${groupId}`,
    name: input.name.slice(0, 100),
    status: 'PAUSED',
    type: 'SPONSORED_UPDATES',
    objectiveType: 'BRAND_AWARENESS',
    costType: 'CPM',
    format: 'STANDARD_UPDATE',
    dailyBudget: { amount: input.dailyBudget.toFixed(2), currencyCode: currency },
    locale: { country: 'US', language: 'en' },
    offsiteDeliveryEnabled: false,
    politicalIntent: 'NOT_POLITICAL',
    runSchedule: { start: now.getTime(), ...(input.endsAt ? { end: input.endsAt.getTime() } : {}) },
    targetingCriteria: { include: { and } },
  };
}

async function linkedInCurrency(accountId: string, token: string) {
  const res = await fetch(`https://api.linkedin.com/rest/adAccounts/${accountId}`, { headers: linkedInHeaders(token) });
  const body = await readJson(res);
  if (!res.ok) throw new Error(body.message || 'LinkedIn did not return the ads account. Check the account id and that the token has rw_ads.');
  return String(body.currency || 'USD');
}

async function createLinkedInCampaign(accountId: string, token: string, input: CampaignCreateInput) {
  const currency = await linkedInCurrency(accountId, token);
  // Every LinkedIn campaign sits in a campaign group; one per boost keeps budgets separate.
  const groupRes = await fetch(`https://api.linkedin.com/rest/adAccounts/${accountId}/adCampaignGroups`, {
    method: 'POST',
    headers: linkedInHeaders(token),
    body: JSON.stringify({
      account: `urn:li:sponsoredAccount:${accountId}`,
      name: `Voxera: ${input.name}`.slice(0, 100),
      status: 'PAUSED',
      runSchedule: { start: Date.now(), ...(input.endsAt ? { end: input.endsAt.getTime() } : {}) },
    }),
  });
  const groupBody = await readJson(groupRes);
  const groupId = groupRes.headers.get('x-restli-id') || groupBody.id;
  if (!groupRes.ok || !groupId) return refused(groupBody.message || 'LinkedIn did not accept the campaign group. Boosting needs the Advertising API.');

  let campaignBody;
  try {
    campaignBody = linkedInCampaignBody(accountId, String(groupId), currency, input);
  } catch (err) {
    return refused(err instanceof Error ? err.message : 'LinkedIn targeting is not valid.');
  }
  const response = await fetch(`https://api.linkedin.com/rest/adAccounts/${accountId}/adCampaigns`, {
    method: 'POST',
    headers: linkedInHeaders(token),
    body: JSON.stringify(campaignBody),
  });
  const body = await readJson(response);
  const id = response.headers.get('x-restli-id') || body.id;
  if (!response.ok || !id) {
    return refused(body.message || 'LinkedIn did not accept the campaign from a normal app.');
  }
  const reference = input.sourceId.startsWith('urn:') ? input.sourceId : `urn:li:share:${input.sourceId}`;
  const creativeResponse = await fetch(`https://api.linkedin.com/rest/adAccounts/${accountId}/creatives`, {
    method: 'POST',
    headers: linkedInHeaders(token),
    body: JSON.stringify({
      campaign: `urn:li:sponsoredCampaign:${id}`,
      intendedStatus: 'PAUSED',
      content: { reference },
    }),
  });
  const creativeBody = await readJson(creativeResponse);
  const creativeId = creativeResponse.headers.get('x-restli-id') || creativeBody.id;
  if (!creativeResponse.ok || !creativeId) {
    return refused(creativeBody.message || 'LinkedIn did not accept the post on this campaign. Only Company Page posts can be sponsored.');
  }
  return paused(String(id), String(creativeId), 'The campaign is paused and is not spending.', String(groupId));
}

async function enableLinkedIn(accountId: string, token: string, campaignId: string, adId: string, groupId: string | null = null) {
  const creativePath = `adAccounts/${accountId}/creatives/${encodeURIComponent(adId)}`;
  const campaignPath = `adAccounts/${accountId}/adCampaigns/${campaignId}`;
  const groupPath = groupId ? `adAccounts/${accountId}/adCampaignGroups/${groupId}` : null;
  return enableInOrder(
    [
      // Boosts get their own campaign group, created paused; it has to be on for the campaign to deliver.
      ...(groupPath
        ? [
            {
              enable: () => linkedInStatus(token, groupPath, 'ACTIVE'),
              pause: () => linkedInStatus(token, groupPath, 'PAUSED'),
            },
          ]
        : []),
      {
        enable: () => linkedInStatus(token, creativePath, 'ACTIVE'),
        pause: () => linkedInStatus(token, creativePath, 'PAUSED'),
      },
      {
        enable: () => linkedInStatus(token, campaignPath, 'ACTIVE'),
        pause: () => linkedInStatus(token, campaignPath, 'PAUSED'),
      },
    ],
    () => linkedInStatus(token, campaignPath, 'PAUSED')
  );
}

function xNote(body: { errors?: Array<{ message?: string }>; title?: string }, fallback: string) {
  return body.errors?.[0]?.message || body.title || fallback;
}

async function xStatus(accountId: string, token: string, path: string, entityStatus: 'ACTIVE' | 'PAUSED') {
  const response = await fetch(`https://ads-api.x.com/12/accounts/${accountId}/${path}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ entity_status: entityStatus }),
  });
  const body = await readJson(response);
  if (!response.ok) return { ok: false, note: xNote(body, 'X left the campaign paused.') };
  return { ok: true, note: 'The campaign is on.' };
}

async function createXCampaign(accountId: string, token: string, input: { name: string; sourceId: string }) {
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const response = await fetch(`https://ads-api.x.com/12/accounts/${accountId}/campaigns`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ name: input.name, entity_status: 'PAUSED' }),
  });
  const body = await readJson(response);
  const id = body.data?.id;
  if (!response.ok || !id) {
    return refused(xNote(body, 'X did not accept the campaign from a normal app.'));
  }
  const lineResponse = await fetch(`https://ads-api.x.com/12/accounts/${accountId}/line_items`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      campaign_id: id,
      name: input.name,
      product_type: 'PROMOTED_TWEETS',
      placements: ['ALL_ON_TWITTER'],
      objective: 'REACH',
      entity_status: 'PAUSED',
      bid_amount_local_micro: 1_000_000,
    }),
  });
  const lineBody = await readJson(lineResponse);
  const lineId = lineBody.data?.id;
  if (!lineResponse.ok || !lineId) {
    return refused(xNote(lineBody, 'X did not accept the post on this campaign.'));
  }
  const tweetResponse = await fetch(`https://ads-api.x.com/12/accounts/${accountId}/promoted_tweets`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ line_item_id: lineId, tweet_ids: [input.sourceId], entity_status: 'PAUSED' }),
  });
  const tweetBody = await readJson(tweetResponse);
  const adId = tweetBody.data?.[0]?.id || tweetBody.data?.id;
  if (!tweetResponse.ok || !adId) {
    return refused(xNote(tweetBody, 'X did not accept the post on this campaign.'));
  }
  return paused(String(id), String(adId), 'The campaign is paused and is not spending.', String(lineId));
}

async function lookupXLineItem(accountId: string, token: string, adId: string) {
  const response = await fetch(`https://ads-api.x.com/12/accounts/${accountId}/promoted_tweets/${adId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = await readJson(response);
  const id = body.data?.line_item_id;
  return id ? String(id) : null;
}

async function enableX(
  accountId: string,
  token: string,
  campaignId: string,
  groupId: string | null,
  adId: string
) {
  const lineId = groupId || (await lookupXLineItem(accountId, token, adId).catch(() => null));
  if (!lineId) {
    return { ok: false, note: 'X did not return the line item, so the campaign stayed paused.' };
  }
  const pause = (path: string) => xStatus(accountId, token, path, 'PAUSED');
  return enableInOrder(
    [
      {
        enable: () => xStatus(accountId, token, `line_items/${lineId}`, 'ACTIVE'),
        pause: () => pause(`line_items/${lineId}`),
      },
      {
        enable: () => xStatus(accountId, token, `promoted_tweets/${adId}`, 'ACTIVE'),
        pause: () => pause(`promoted_tweets/${adId}`),
      },
      {
        enable: () => xStatus(accountId, token, `campaigns/${campaignId}`, 'ACTIVE'),
        pause: () => pause(`campaigns/${campaignId}`),
      },
    ],
    () => pause(`campaigns/${campaignId}`)
  );
}

async function pinterestStatus(
  accountId: string,
  token: string,
  kind: 'campaigns' | 'ad_groups' | 'ads',
  id: string,
  status: 'ACTIVE' | 'PAUSED'
) {
  const response = await fetch(`https://api.pinterest.com/v5/ad_accounts/${accountId}/${kind}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify([{ id, status }]),
  });
  const body = await readJson(response);
  if (!response.ok) return { ok: false, note: body.message || 'Pinterest left the campaign paused.' };
  return { ok: true, note: 'The campaign is on.' };
}

async function createPinterestCampaign(
  accountId: string,
  token: string,
  input: { name: string; dailyBudget: number; sourceId: string }
) {
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const response = await fetch(`https://api.pinterest.com/v5/ad_accounts/${accountId}/campaigns`, {
    method: 'POST',
    headers,
    body: JSON.stringify([
      {
        name: input.name,
        status: 'PAUSED',
        objective_type: 'AWARENESS',
        daily_spend_cap: Math.round(input.dailyBudget * 1_000_000),
      },
    ]),
  });
  const body = await readJson(response);
  const id = body.items?.[0]?.data?.id || body[0]?.id;
  if (!response.ok || !id) {
    return refused(body.message || body.items?.[0]?.exceptions?.[0]?.message || 'Pinterest did not accept the campaign.');
  }
  const groupResponse = await fetch(`https://api.pinterest.com/v5/ad_accounts/${accountId}/ad_groups`, {
    method: 'POST',
    headers,
    body: JSON.stringify([{ name: input.name, campaign_id: id, status: 'PAUSED', billable_event: 'IMPRESSION' }]),
  });
  const groupBody = await readJson(groupResponse);
  const groupId = groupBody.items?.[0]?.data?.id || groupBody[0]?.id;
  if (!groupResponse.ok || !groupId) {
    return refused(groupBody.message || 'Pinterest did not accept the post on this campaign.');
  }
  const adResponse = await fetch(`https://api.pinterest.com/v5/ad_accounts/${accountId}/ads`, {
    method: 'POST',
    headers,
    body: JSON.stringify([
      {
        ad_group_id: groupId,
        creative_type: 'REGULAR',
        pin_id: input.sourceId,
        status: 'PAUSED',
        name: input.name,
      },
    ]),
  });
  const adBody = await readJson(adResponse);
  const adId = adBody.items?.[0]?.data?.id || adBody[0]?.id;
  if (!adResponse.ok || !adId) {
    return refused(adBody.message || adBody.items?.[0]?.exceptions?.[0]?.message || 'Pinterest did not accept the post on this campaign.');
  }
  return paused(String(id), String(adId), 'The campaign is paused and is not spending.', String(groupId));
}

async function lookupPinterestAdGroup(accountId: string, token: string, adId: string) {
  const response = await fetch(`https://api.pinterest.com/v5/ad_accounts/${accountId}/ads/${adId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = await readJson(response);
  const id = body.ad_group_id;
  return id ? String(id) : null;
}

async function enablePinterest(
  accountId: string,
  token: string,
  campaignId: string,
  groupId: string | null,
  adId: string
) {
  const adGroupId = groupId || (await lookupPinterestAdGroup(accountId, token, adId).catch(() => null));
  if (!adGroupId) {
    return { ok: false, note: 'Pinterest did not return the ad group, so the campaign stayed paused.' };
  }
  const pause = (kind: 'campaigns' | 'ad_groups' | 'ads', id: string) =>
    pinterestStatus(accountId, token, kind, id, 'PAUSED');
  return enableInOrder(
    [
      {
        enable: () => pinterestStatus(accountId, token, 'ad_groups', adGroupId, 'ACTIVE'),
        pause: () => pause('ad_groups', adGroupId),
      },
      {
        enable: () => pinterestStatus(accountId, token, 'ads', adId, 'ACTIVE'),
        pause: () => pause('ads', adId),
      },
      {
        enable: () => pinterestStatus(accountId, token, 'campaigns', campaignId, 'ACTIVE'),
        pause: () => pause('campaigns', campaignId),
      },
    ],
    () => pause('campaigns', campaignId)
  );
}

async function fetchCampaignInsights(
  provider: string,
  accountId: string,
  token: string,
  networkCampaignId: string
): Promise<{ insights: Record<string, number> | null; note: string | null }> {
  try {
    if (provider === 'facebook' || provider === 'instagram') {
      const response = await fetch(
        `https://graph.facebook.com/v21.0/${networkCampaignId}/insights?fields=impressions,clicks,spend,reach`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const body = await readJson(response);
      const row = body.data?.[0];
      if (!response.ok || !row) {
        return { insights: null, note: body.error?.message || 'Meta did not return insights for this campaign.' };
      }
      return {
        insights: {
          impressions: Number(row.impressions || 0),
          clicks: Number(row.clicks || 0),
          spend: Number(row.spend || 0),
          reach: Number(row.reach || 0),
        },
        note: null,
      };
    }
    if (provider === 'tiktok') {
      const response = await fetch('https://business-api.tiktok.com/open_api/v1.3/report/integrated/get/', {
        method: 'POST',
        headers: { 'Access-Token': token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          advertiser_id: accountId,
          report_type: 'BASIC',
          data_level: 'AUCTION_CAMPAIGN',
          dimensions: ['campaign_id'],
          metrics: ['impressions', 'clicks', 'spend'],
          filters: [{ field_name: 'campaign_ids', filter_type: 'IN', filter_value: [networkCampaignId] }],
        }),
      });
      const body = await readJson(response);
      const row = body.data?.list?.[0]?.metrics;
      if (!response.ok || body.code || !row) {
        return { insights: null, note: body.message || 'TikTok did not return insights for this campaign.' };
      }
      return {
        insights: {
          impressions: Number(row.impressions || 0),
          clicks: Number(row.clicks || 0),
          spend: Number(row.spend || 0),
        },
        note: null,
      };
    }
    if (provider === 'youtube') {
      const developerToken = config.ai.googleAdsDeveloperToken;
      if (!developerToken) {
        return { insights: null, note: 'YouTube insights need a Google Ads developer token.' };
      }
      const customer = accountId.replace(/-/g, '');
      const response = await fetch(`https://googleads.googleapis.com/v18/customers/${customer}/googleAds:searchStream`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'developer-token': developerToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: `SELECT metrics.impressions, metrics.clicks, metrics.cost_micros FROM campaign WHERE campaign.resource_name = '${networkCampaignId}'`,
        }),
      });
      const body = await readJson(response);
      const row = Array.isArray(body) ? body[0]?.results?.[0]?.metrics : body.results?.[0]?.metrics;
      if (!response.ok || !row) {
        return { insights: null, note: body.error?.message || 'YouTube did not return insights for this campaign.' };
      }
      return {
        insights: {
          impressions: Number(row.impressions || 0),
          clicks: Number(row.clicks || 0),
          spend: Number(row.costMicros || row.cost_micros || 0) / 1_000_000,
        },
        note: null,
      };
    }
    if (provider === 'linkedin') {
      const start = new Date(Date.now() - 365 * 86_400_000);
      const range = `(start:(year:${start.getUTCFullYear()},month:${start.getUTCMonth() + 1},day:${start.getUTCDate()}))`;
      const campaign = encodeURIComponent(`urn:li:sponsoredCampaign:${networkCampaignId}`);
      const response = await fetch(
        `https://api.linkedin.com/rest/adAnalytics?q=analytics&pivot=CAMPAIGN&timeGranularity=ALL&dateRange=${range}&campaigns=List(${campaign})&fields=impressions,clicks,costInLocalCurrency`,
        { headers: linkedInHeaders(token) }
      );
      const body = await readJson(response);
      const row = body.elements?.[0];
      if (!response.ok) return { insights: null, note: body.message || 'LinkedIn did not return insights for this campaign.' };
      return {
        insights: {
          impressions: Number(row?.impressions || 0),
          clicks: Number(row?.clicks || 0),
          spend: Number(row?.costInLocalCurrency || 0),
        },
        note: null,
      };
    }
    return { insights: null, note: 'This network does not return campaign insights to a normal app.' };
  } catch (error) {
    return { insights: null, note: error instanceof Error ? error.message : 'The network did not return insights.' };
  }
}

export const adsService = new AdsService();
