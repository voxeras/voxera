import { meteredXRead } from '../../common/vendors';
import { PublicationModel } from '@voxera/db/models/publication.model';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { NotFoundError } from '../../common/errors/not-found-error';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { providerRegistry } from '../social/provider-registry.service';
import { loadDecryptedCredentials } from '../social/social-credentials.helper';
import type { TenantContext } from '@voxera/types';
import type { PostInsights } from '@voxera/social';

const INSIGHTS_PROVIDERS = [
  'facebook',
  'instagram',
  'youtube',
  'meta',
  'x',
  'twitter',
  'linkedin',
  'threads',
  'pinterest',
  'tiktok',
];

export class InsightsService {
  async getPublicationInsights(tenantContext: TenantContext, publicationId: string) {
    const query: Record<string, unknown> = {
      _id: publicationId,
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    };
    if (tenantContext.workspaceId) {
      query.workspaceId = tenantContext.workspaceId;
    }

    const publication = await PublicationModel.findOne(query);
    if (!publication) throw new NotFoundError('Publication not found');
    return this.refreshPublicationInsights(publication);
  }

  async getLatestPublishedInsights(tenantContext: TenantContext, provider?: string) {
    const query: Record<string, unknown> = {
      organizationId: tenantContext.organizationId,
      status: 'published',
      deletedAt: null,
      providerPublicationId: { $nin: [null, ''] },
      provider: provider && provider !== 'all' ? provider : { $in: INSIGHTS_PROVIDERS },
    };
    if (tenantContext.workspaceId) {
      query.workspaceId = tenantContext.workspaceId;
    }

    const publications = await PublicationModel.aggregate([
      { $match: query },
      { $sort: { publishedAt: -1 } },
      {
        $group: {
          _id: '$provider',
          doc: { $first: '$$ROOT' },
        },
      },
    ]);

    const results = [];
    for (const row of publications) {
      const publication = row.doc;
      try {
        const hydrated = await PublicationModel.findById(publication._id);
        if (!hydrated) continue;
        results.push({
          publicationId: hydrated._id.toString(),
          provider: hydrated.provider,
          providerPublicationId: hydrated.providerPublicationId,
          publishedAt: hydrated.publishedAt,
          contentPreview: (hydrated.content?.text || '').slice(0, 120),
          insights: await this.refreshPublicationInsights(hydrated),
        });
      } catch (error: any) {
        results.push({
          publicationId: String(publication._id),
          provider: publication.provider,
          providerPublicationId: publication.providerPublicationId,
          publishedAt: publication.publishedAt,
          contentPreview: (publication.content?.text || '').slice(0, 120),
          error: error.message,
        });
      }
    }
    return { items: results };
  }

  async refreshLatestForConnectedAccounts(): Promise<{ refreshed: number }> {
    const publications = await PublicationModel.aggregate([
      {
        $match: {
          status: 'published',
          deletedAt: null,
          provider: { $in: INSIGHTS_PROVIDERS },
          providerPublicationId: { $nin: [null, ''] },
        },
      },
      { $sort: { publishedAt: -1 } },
      {
        $group: {
          _id: '$socialProviderAccountId',
          publicationId: { $first: '$_id' },
        },
      },
      { $limit: 50 },
    ]);

    let refreshed = 0;
    for (const row of publications) {
      const publication = await PublicationModel.findById(row.publicationId);
      if (!publication) continue;
      try {
        await this.refreshPublicationInsights(publication);
        refreshed += 1;
      } catch {
        // Keep last successful snapshot if a live fetch fails
      }
    }
    return { refreshed };
  }

  private async refreshPublicationInsights(publication: any): Promise<PostInsights> {
    if (!publication.providerPublicationId) {
      throw new BadRequestError('Publication has no provider post id yet');
    }

    const account = await SocialProviderAccountModel.findById(publication.socialProviderAccountId);
    if (!account) throw new NotFoundError('Social account not found');

    const adapter = providerRegistry.get(publication.provider);
    if (!adapter.fetchPostInsights) {
      throw new BadRequestError('This network does not return post results.');
    }

    const credentials = await loadDecryptedCredentials(
      account._id.toString(),
      publication.organizationId
    );
    if (!credentials) {
      throw new BadRequestError('No credentials available to fetch insights');
    }

    const fetchInsights = () => adapter.fetchPostInsights!({
      credentials,
      providerPublicationId: publication.providerPublicationId,
      account: {
        id: account._id.toString(),
        providerAccountId: account.providerAccountId,
        providerAccountType: account.providerAccountType,
        username: account.username,
        displayName: account.displayName,
      },
    });
    // An X post's results are one paid read, counted against the plan's X read allowance.
    const insights = publication.provider === 'x' || publication.provider === 'twitter'
      ? await meteredXRead(publication.organizationId, fetchInsights, () => 1)
      : await fetchInsights();

    const metadata = {
      ...((publication.publicationMetadata as Record<string, unknown>) || {}),
      insights,
      metrics: {
        impressions: insights.impressions || 0,
        engagements: insights.engagements || 0,
        reach: insights.reach || insights.impressions || insights.videoViews || 0,
        likes: insights.likes || 0,
        comments: insights.comments || 0,
        clicks: insights.clicks || 0,
        videoViews: insights.videoViews || 0,
      },
    };
    publication.publicationMetadata = metadata;
    await publication.save();
    return insights;
  }
}

export const insightsService = new InsightsService();
