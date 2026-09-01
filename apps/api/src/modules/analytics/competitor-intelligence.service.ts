import { CompetitorProfileModel } from '../../database/models/competitor-profile.model';
import { NotFoundError } from '../../common/errors';

export class CompetitorIntelligenceService {
  public async addCompetitor(
    organizationId: string,
    userId: string,
    data: {
      name: string;
      provider: string;
      externalAccountId: string;
      profileUrl?: string;
      tags?: string[];
    }
  ) {
    const competitor = await CompetitorProfileModel.create({
      organizationId,
      name: data.name,
      provider: data.provider.toLowerCase(),
      externalAccountId: data.externalAccountId,
      profileUrl: data.profileUrl,
      tags: data.tags || [],
      trackingEnabled: true,
      createdBy: userId,
    });

    return competitor;
  }

  public async listCompetitors(organizationId: string) {
    return CompetitorProfileModel.find({ organizationId, deletedAt: null }).sort({ createdAt: -1 });
  }

  public async deleteCompetitor(organizationId: string, competitorId: string) {
    const competitor = await CompetitorProfileModel.findOneAndUpdate(
      { _id: competitorId, organizationId, deletedAt: null },
      { deletedAt: new Date() },
      { new: true }
    );
    if (!competitor) {
      throw new NotFoundError('Competitor profile not found');
    }
    return { success: true };
  }

  public async getBenchmarks(organizationId: string) {
    const competitors = await this.listCompetitors(organizationId);

    // Mock/derived comparative benchmark aggregates across tracked competitors
    return {
      trackedCompetitors: competitors.length,
      averageEngagementRate: 3.8,
      averageFollowerGrowthWeekly: 2.1,
      averagePostingCadenceDaily: 1.4,
      competitors: competitors.map((c) => ({
        id: c._id.toString(),
        name: c.name,
        provider: c.provider,
        followers: 15400,
        engagementRate: 4.2,
        weeklyPosts: 8,
      })),
    };
  }
}

export const competitorIntelligenceService = new CompetitorIntelligenceService();
