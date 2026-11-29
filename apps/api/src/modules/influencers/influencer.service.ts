import { InfluencerModel, INFLUENCER_STAGES } from '@voxera/db/models/influencer.model';
import { InfluencerCollaborationModel, COLLAB_STATUSES } from '@voxera/db/models/influencer-collaboration.model';
import { ShortLinkModel } from '@voxera/db/models/short-link.model';
import { BadRequestError, NotFoundError } from '../../common/errors';
import { LinkService } from '../links/link.service';
import { ga4Service } from '../analytics/ga4.service';
import { logger } from '../../common/utils/logger';

export { INFLUENCER_STAGES, COLLAB_STATUSES };

/** lowercase-hyphen slug, safe for UTM values. */
export function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/^@/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'creator';
}

/** Adds UTM tags so GA4 attributes visits to this creator (utm_content) within the campaign. */
export function buildTrackedDestination(destination: string, input: { campaignSlug: string; handle: string; provider: string }) {
  let url: URL;
  try {
    url = new URL(destination);
  } catch {
    throw new BadRequestError('Enter a full link, starting with https://');
  }
  if (!/^https?:$/.test(url.protocol)) throw new BadRequestError('The link must start with http:// or https://');
  const utm = { source: slugify(input.provider || 'influencer'), medium: 'social', campaign: input.campaignSlug, content: slugify(input.handle) };
  url.searchParams.set('utm_source', utm.source);
  url.searchParams.set('utm_medium', utm.medium);
  url.searchParams.set('utm_campaign', utm.campaign);
  url.searchParams.set('utm_content', utm.content);
  return { url: url.toString(), utm };
}

export interface CollabResult {
  clicks: number;
  sessions: number | null;
  conversions: number | null;
  revenue: number | null;
}

export class InfluencerService {
  async results(organizationId: string, workspaceId: string, collabs: Array<{ _id: unknown; linkCode: string; utm: { campaign: string; content: string } }>) {
    const links = await ShortLinkModel.find({ organizationId, code: { $in: collabs.map((c) => c.linkCode) } }).select('code clicks').lean();
    const clicks = new Map(links.map((l) => [l.code, l.clicks || 0]));
    let ga: Awaited<ReturnType<typeof ga4Service.campaignContent>> = null;
    try {
      ga = await ga4Service.campaignContent(organizationId, workspaceId, [...new Set(collabs.map((c) => c.utm.campaign))]);
    } catch (err) {
      logger.warn({ err }, 'GA4 influencer report failed');
    }
    const out = new Map<string, CollabResult>();
    for (const c of collabs) {
      const row = ga?.find((r) => r.campaign === c.utm.campaign && r.content === c.utm.content);
      out.set(String(c._id), {
        clicks: clicks.get(c.linkCode) || 0,
        sessions: ga ? row?.sessions || 0 : null,
        conversions: ga ? row?.conversions || 0 : null,
        revenue: ga ? row?.revenue || 0 : null,
      });
    }
    return { results: out, ga4Connected: ga !== null };
  }

  async createCollaboration(
    organizationId: string,
    workspaceId: string,
    influencerId: string,
    input: { title: string; campaignName: string; campaignId?: string; deliverables: string; guidelines?: string; dueDate?: Date; fee?: { amount: number; currency: string }; destinationUrl: string; provider?: string; promoCode?: string }
  ) {
    const influencer = await InfluencerModel.findOne({ _id: influencerId, workspaceId });
    if (!influencer) throw new NotFoundError('Creator not found');
    const handle = influencer.handles[0];
    const campaignSlug = slugify(input.campaignName);
    const tracked = buildTrackedDestination(input.destinationUrl, { campaignSlug, handle: handle?.handle || influencer.name, provider: input.provider || handle?.provider || 'influencer' });
    const link = await new LinkService().create(organizationId, workspaceId, tracked.url);
    return InfluencerCollaborationModel.create({
      organizationId,
      workspaceId,
      influencerId,
      campaignId: input.campaignId,
      campaignSlug,
      title: input.title,
      brief: { deliverables: input.deliverables, guidelines: input.guidelines, dueDate: input.dueDate },
      fee: input.fee,
      destinationUrl: input.destinationUrl,
      linkCode: link.code,
      trackedUrl: link.url,
      utm: tracked.utm,
      promoCode: input.promoCode?.trim().toUpperCase() || undefined,
      contentUrls: [],
    });
  }

  /** Totals per creator and overall: spend, clicks, sessions, conversions, revenue, cost per click and ROI. */
  async report(organizationId: string, workspaceId: string) {
    const [influencers, collabs] = await Promise.all([
      InfluencerModel.find({ workspaceId }).select('name handles stage').lean(),
      InfluencerCollaborationModel.find({ workspaceId, status: { $ne: 'cancelled' } }).lean(),
    ]);
    const { results, ga4Connected } = await this.results(organizationId, workspaceId, collabs);
    const rows = influencers.map((inf) => {
      const mine = collabs.filter((c) => c.influencerId === String(inf._id));
      const sum = (pick: (r: CollabResult) => number | null) => mine.reduce((n, c) => n + (pick(results.get(String(c._id))!) || 0), 0);
      const spend = mine.reduce((n, c) => n + (c.fee?.amount || 0), 0);
      const clicks = sum((r) => r.clicks);
      const revenue = ga4Connected ? sum((r) => r.revenue) : null;
      return {
        influencerId: String(inf._id),
        name: inf.name,
        handle: inf.handles[0]?.handle || '',
        collaborations: mine.length,
        spend,
        clicks,
        sessions: ga4Connected ? sum((r) => r.sessions) : null,
        conversions: ga4Connected ? sum((r) => r.conversions) : null,
        revenue,
        costPerClick: clicks ? Math.round((spend / clicks) * 100) / 100 : null,
        roi: revenue !== null && spend ? Math.round(((revenue - spend) / spend) * 100) : null,
        promoRedemptions: mine.reduce((n, c) => n + (c.promoRedemptions || 0), 0),
      };
    });
    return { ga4Connected, rows: rows.filter((r) => r.collaborations > 0).sort((a, b) => b.clicks - a.clicks) };
  }
}

export const influencerService = new InfluencerService();
