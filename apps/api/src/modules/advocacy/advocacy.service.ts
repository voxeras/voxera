import { AdvocacyContentModel } from '../../database/models/advocacy-content.model';
import { AdvocacyShareModel } from '../../database/models/advocacy-share.model';
import { SocialProviderAccountModel } from '../../database/models/social-provider-account.model';
import { UserModel } from '../../database/models/user.model';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { NotFoundError } from '../../common/errors/not-found-error';
import { contentService } from '../content/content.service';
import { publicationService } from '../publications/publication.service';
import { publishingService } from '../publishing/publishing.service';
import type { TenantContext } from '@voxera/types';

function presentPack(pack: {
  _id: { toString(): string };
  title: string;
  text: string;
  mediaAssetIds: string[];
  approved: boolean;
  createdAt?: Date;
}) {
  return {
    id: pack._id.toString(),
    title: pack.title,
    text: pack.text,
    mediaAssetIds: pack.mediaAssetIds,
    approved: pack.approved,
    createdAt: pack.createdAt?.toISOString(),
  };
}

export class AdvocacyService {
  async listPacks(organizationId: string, workspaceId: string) {
    const packs = await AdvocacyContentModel.find({
      organizationId,
      workspaceId,
      deletedAt: null,
    }).sort({ createdAt: -1 });
    return packs.map(presentPack);
  }

  async createPack(
    organizationId: string,
    workspaceId: string,
    userId: string,
    data: { title: string; text: string; mediaAssetIds?: string[] }
  ) {
    if (!workspaceId) throw new BadRequestError('Workspace context is required');
    const title = data.title.trim();
    const text = data.text.trim();
    if (!title || !text) throw new BadRequestError('An advocacy pack needs a title and text.');
    const pack = await AdvocacyContentModel.create({
      organizationId,
      workspaceId,
      title,
      text,
      mediaAssetIds: data.mediaAssetIds || [],
      approved: true,
      createdBy: userId,
    });
    return presentPack(pack);
  }

  async listAccounts(organizationId: string, userId: string) {
    const accounts = await SocialProviderAccountModel.find({
      organizationId,
      createdBy: userId,
      accountPurpose: 'advocacy',
      status: 'active',
      deletedAt: null,
    });
    return accounts.map((account) => ({
      id: account._id.toString(),
      provider: account.provider,
      username: account.username,
      displayName: account.displayName,
      accountPurpose: account.accountPurpose || 'advocacy',
    }));
  }

  async bindAccount(organizationId: string, userId: string, accountId: string, purpose: 'advocacy' | 'workspace') {
    const account = await SocialProviderAccountModel.findOne({
      _id: accountId,
      organizationId,
      createdBy: userId,
      deletedAt: null,
    });
    if (!account) throw new NotFoundError('Social account not found');
    account.accountPurpose = purpose;
    await account.save();
    return {
      id: account._id.toString(),
      provider: account.provider,
      username: account.username,
      accountPurpose: account.accountPurpose,
    };
  }

  async share(
    organizationId: string,
    workspaceId: string,
    userId: string,
    tenantContext: TenantContext,
    data: { packId: string; socialProviderAccountId: string }
  ) {
    if (!workspaceId) throw new BadRequestError('Workspace context is required');
    const pack = await AdvocacyContentModel.findOne({
      _id: data.packId,
      organizationId,
      workspaceId,
      approved: true,
      deletedAt: null,
    });
    if (!pack) throw new NotFoundError('Advocacy pack not found');
    const account = await SocialProviderAccountModel.findOne({
      _id: data.socialProviderAccountId,
      organizationId,
      createdBy: userId,
      accountPurpose: 'advocacy',
      status: 'active',
      deletedAt: null,
    });
    if (!account) {
      throw new BadRequestError('Bind a personal advocacy account before sharing.');
    }

    const content = await contentService.createContentItem(userId, tenantContext, {
      title: pack.title,
      contentType: 'post',
      tags: [],
      labels: [],
      metadata: { text: pack.text, source: 'advocacy' },
    });
    const publication = await publicationService.createPublication(
      userId,
      tenantContext,
      content._id.toString(),
      {
        socialProviderAccountId: account._id.toString(),
        targetType: 'post',
        content: { text: pack.text, hashtags: [] },
        mediaAssetIds: pack.mediaAssetIds || [],
        thread: [],
        providerOptions: {},
        publicationMetadata: { source: 'advocacy' },
      }
    );
    let publishedId: string | null = null;
    let note: string | null = null;
    try {
      const published = await publishingService.executePublish(publication._id.toString(), {
        correlationId: `advocacy_${publication._id.toString()}`,
        actorId: userId,
      });
      publishedId = published.publication.providerPublicationId || null;
      if (!published.success || !publishedId) {
        note = 'The network did not return a publication id.';
      }
    } catch (error) {
      note = error instanceof Error ? error.message : 'The network did not accept this share.';
    }
    const share = await AdvocacyShareModel.create({
      organizationId,
      workspaceId,
      packId: pack._id.toString(),
      userId,
      socialProviderAccountId: account._id.toString(),
      publicationId: publication._id.toString(),
      providerPublicationId: publishedId,
      status: publishedId ? 'published' : 'failed',
      note,
    });
    return {
      id: share._id.toString(),
      status: share.status,
      providerPublicationId: share.providerPublicationId,
      note: share.note,
    };
  }

  async leaderboard(organizationId: string, workspaceId: string) {
    const shares = await AdvocacyShareModel.aggregate([
      {
        $match: {
          organizationId,
          workspaceId,
          deletedAt: null,
          providerPublicationId: { $nin: [null, ''] },
        },
      },
      { $group: { _id: '$userId', shares: { $sum: 1 } } },
      { $sort: { shares: -1 } },
      { $limit: 20 },
    ]);
    const users = await UserModel.find({ _id: { $in: shares.map((row) => row._id) } }).lean();
    const names = new Map(users.map((user) => [user._id.toString(), user.firstName || user.email]));
    return shares.map((row) => ({
      userId: String(row._id),
      name: names.get(String(row._id)) || 'Teammate',
      shares: row.shares,
    }));
  }
}

export const advocacyService = new AdvocacyService();
