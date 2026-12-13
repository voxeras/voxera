import { CampaignModel } from '@voxera/db/models/campaign.model';
import { ContentItemModel } from '@voxera/db/models/content-item.model';
import { PublicationModel } from '@voxera/db/models/publication.model';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { NotFoundError } from '../../common/errors/not-found-error';

function present(campaign: { _id: { toString(): string }; name: string; startsAt: Date; endsAt: Date }) {
  return {
    id: campaign._id.toString(),
    name: campaign.name,
    startsAt: campaign.startsAt,
    endsAt: campaign.endsAt,
  };
}

export class CampaignService {
  async list(organizationId: string, workspaceId: string) {
    const rows = await CampaignModel.find({
      organizationId,
      ...(workspaceId ? { workspaceId } : {}),
      deletedAt: null,
    }).sort({ startsAt: -1 });
    return rows.map(present);
  }

  async create(
    organizationId: string,
    workspaceId: string,
    userId: string,
    input: { name: string; startsAt: Date; endsAt: Date }
  ) {
    if (!workspaceId) throw new BadRequestError('Workspace context is required');
    if (input.endsAt < input.startsAt) throw new BadRequestError('The campaign end is before the start.');
    const campaign = await CampaignModel.create({
      organizationId,
      workspaceId,
      name: input.name,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      createdBy: userId,
    });
    return present(campaign);
  }

  async remove(organizationId: string, workspaceId: string, campaignId: string) {
    const campaign = await CampaignModel.findOneAndUpdate(
      { _id: campaignId, organizationId, ...(workspaceId ? { workspaceId } : {}), deletedAt: null },
      { $set: { deletedAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!campaign) throw new NotFoundError('Campaign not found');
    return { success: true };
  }
}

export async function listCampaignPosts(campaignId?: string | null) {
  if (!campaignId) return [];
  const campaign = await CampaignModel.findOne({ _id: campaignId, deletedAt: null });
  if (!campaign) return [];
  const items = await ContentItemModel.find({
    organizationId: campaign.organizationId,
    workspaceId: campaign.workspaceId,
    campaignId,
    deletedAt: null,
  }).select('_id');
  const ids = items.map((item) => item._id.toString());
  if (ids.length === 0) return [];
  const posts = await PublicationModel.find({
    organizationId: campaign.organizationId,
    contentItemId: { $in: ids },
    deletedAt: null,
    $or: [
      { scheduledAtUtc: { $gte: campaign.startsAt, $lte: campaign.endsAt } },
      { publishedAt: { $gte: campaign.startsAt, $lte: campaign.endsAt } },
    ],
  })
    .sort({ scheduledAtUtc: 1 })
    .limit(50);
  return posts.map((post) => ({
    id: post._id.toString(),
    provider: post.provider,
    status: post.status,
    text: (post.content?.text || '').slice(0, 140),
    at: post.scheduledAtUtc || post.publishedAt,
  }));
}

export const campaignService = new CampaignService();
