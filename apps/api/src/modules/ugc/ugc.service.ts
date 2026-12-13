import { UgcAssetModel } from '@voxera/db/models/ugc-asset.model';
import { ListeningMatchModel } from '@voxera/db/models/listening-match.model';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { NotFoundError } from '../../common/errors/not-found-error';

export class UgcService {
  async candidates(organizationId: string, workspaceId: string) {
    const matches = await ListeningMatchModel.find({
      organizationId,
      workspaceId,
      deletedAt: null,
      'author.followersCount': { $gt: 0 },
    })
      .sort({ publishedAt: -1 })
      .limit(50);
    return matches.map((match) => ({
      id: match._id.toString(),
      provider: match.provider,
      authorName: match.author?.name,
      authorHandle: match.author?.handle,
      followersCount: match.author?.followersCount || 0,
      content: match.content,
      url: match.url || null,
    }));
  }

  async list(organizationId: string, workspaceId: string) {
    const rows = await UgcAssetModel.find({ organizationId, workspaceId, deletedAt: null }).sort({ createdAt: -1 });
    return rows.map((row) => ({
      id: row._id.toString(),
      matchId: row.matchId,
      provider: row.provider,
      authorName: row.authorName,
      authorHandle: row.authorHandle,
      followersCount: row.followersCount,
      content: row.content,
      url: row.url,
      hasPermission: row.hasPermission,
      mediaAssetId: row.mediaAssetId,
    }));
  }

  async save(
    organizationId: string,
    workspaceId: string,
    userId: string,
    matchId: string,
    hasPermission: boolean
  ) {
    const match = await ListeningMatchModel.findOne({
      _id: matchId,
      organizationId,
      workspaceId,
      deletedAt: null,
    });
    if (!match) throw new NotFoundError('Mention not found');
    if (!match.author?.followersCount) {
      throw new BadRequestError('This mention has no follower count from the network.');
    }
    const row = await UgcAssetModel.findOneAndUpdate(
      { organizationId, workspaceId, matchId },
      {
        $set: {
          provider: match.provider,
          authorName: match.author.name || match.author.handle || 'Someone',
          authorHandle: match.author.handle || match.author.name || 'unknown',
          followersCount: match.author.followersCount,
          content: match.content,
          url: match.url || null,
          hasPermission,
          createdBy: userId,
          deletedAt: null,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
    return {
      id: row._id.toString(),
      hasPermission: row.hasPermission,
    };
  }
}

export const ugcService = new UgcService();
