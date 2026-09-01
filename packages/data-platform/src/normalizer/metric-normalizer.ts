import { MetricSnapshotPayload } from '../interfaces';

export class MetricNormalizer {
  /**
   * Normalizes raw social platform analytics payload into standardized MetricSnapshot structure.
   */
  public static normalize(
    provider: string,
    raw: Record<string, any>,
    context: {
      organizationId: string;
      workspaceId?: string;
      socialProviderAccountId: string;
      contentId?: string;
      publicationId?: string;
      metricDate?: Date;
    }
  ): MetricSnapshotPayload {
    const impressions = Number(raw.impressions || raw.views || raw.viewCount || 0);
    const reach = Number(raw.reach || raw.uniqueViews || raw.impressions || 0);
    const likes = Number(raw.likes || raw.favoriteCount || raw.likeCount || 0);
    const comments = Number(raw.comments || raw.commentCount || raw.replies || 0);
    const shares = Number(raw.shares || raw.retweets || raw.reposts || raw.shareCount || 0);
    const saves = Number(raw.saves || raw.bookmarks || raw.bookmarkCount || 0);
    const clicks = Number(raw.clicks || raw.urlClicks || raw.linkClicks || 0);
    const videoViews = Number(raw.videoViews || raw.videoPlayCount || 0);
    const watchTime = Number(raw.watchTime || raw.totalTimeWatched || 0);
    const followers = Number(raw.followers || raw.followerCount || raw.subscribers || 0);
    const profileViews = Number(raw.profileViews || raw.pageViews || 0);

    const engagement =
      Number(raw.engagement || raw.totalInteractions || 0) ||
      likes + comments + shares + saves + clicks;

    return {
      organizationId: context.organizationId,
      workspaceId: context.workspaceId,
      provider: provider.toLowerCase(),
      socialProviderAccountId: context.socialProviderAccountId,
      contentId: context.contentId,
      publicationId: context.publicationId,
      metricDate: context.metricDate || new Date(),
      metrics: {
        impressions,
        reach,
        engagement,
        likes,
        comments,
        shares,
        saves,
        clicks,
        videoViews,
        watchTime,
        followers,
        profileViews,
      },
      metadata: raw.metadata || {},
    };
  }
}
