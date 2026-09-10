import { ListeningQueryModel } from '../../database/models/listening-query.model';
import { ListeningMatchModel } from '../../database/models/listening-match.model';
import { ListeningAlertRuleModel } from '../../database/models/listening-alert-rule.model';
import { WorkspaceModel } from '../../database/models/workspace.model';
import { MockAiProvider } from '@voxera/ai';

export class ListeningService {
  private readonly ai = new MockAiProvider();

  public async listStreams(organizationId: string, workspaceId: string) {
    if (!workspaceId) {
      const defaultWs = await WorkspaceModel.findOne({ organizationId, deletedAt: null });
      if (defaultWs) workspaceId = defaultWs._id.toString();
    }
    let streams = await ListeningQueryModel.find({
      organizationId,
      ...(workspaceId ? { workspaceId } : {}),
      deletedAt: null,
    }).sort({ createdAt: -1 });

    if (streams.length === 0) {
      const created = await ListeningQueryModel.create({
        organizationId,
        workspaceId,
        name: 'Voxera Brand Stream',
        description: 'Global monitoring of Voxera mentions, reviews, and sentiment',
        keywords: ['voxera', 'voxera saas', 'voxerapublish'],
        excludedKeywords: ['jobs', 'careers'],
        matchTypes: ['keyword', 'hashtag', 'mention'],
        languages: ['en'],
        providers: ['instagram', 'linkedin', 'x'],
        enabled: true,
        createdBy: 'system',
      });
      streams = [created];
    }

    return streams.map((s) => ({
      id: s._id.toString(),
      name: s.name,
      description: s.description,
      keywords: s.keywords,
      excludedKeywords: s.excludedKeywords,
      matchTypes: s.matchTypes,
      languages: s.languages,
      providers: s.providers,
      enabled: s.enabled,
      createdAt: s.createdAt.toISOString(),
    }));
  }

  public async createStream(
    organizationId: string,
    workspaceId: string,
    userId: string,
    data: any
  ) {
    const stream = await ListeningQueryModel.create({
      ...data,
      organizationId,
      workspaceId,
      createdBy: userId,
    });

    return {
      id: stream._id.toString(),
      name: stream.name,
      description: stream.description,
      keywords: stream.keywords,
      excludedKeywords: stream.excludedKeywords,
      matchTypes: stream.matchTypes,
      languages: stream.languages,
      providers: stream.providers,
      enabled: stream.enabled,
      createdAt: stream.createdAt.toISOString(),
    };
  }

  public async getFeed(
    organizationId: string,
    workspaceId: string,
    filters?: { streamId?: string; sentiment?: string }
  ) {
    if (!workspaceId) {
      const defaultWs = await WorkspaceModel.findOne({ organizationId, deletedAt: null });
      if (defaultWs) workspaceId = defaultWs._id.toString();
    }
    const query: any = { organizationId, deletedAt: null };
    if (workspaceId) query.workspaceId = workspaceId;
    if (filters?.streamId && filters.streamId !== 'all') query.queryId = filters.streamId;
    if (filters?.sentiment && filters.sentiment !== 'all') query.sentiment = filters.sentiment;

    let matches = await ListeningMatchModel.find(query).sort({ publishedAt: -1 }).limit(50);

    if (matches.length === 0) {
      // Seed sample matches
      const sampleText = 'Voxera social scheduling is seriously incredible. The multi-provider UI is so clean!';
      const aiResult = await this.ai.classifySentiment(sampleText);

      const created = await ListeningMatchModel.create({
        organizationId,
        workspaceId,
        queryId: 'stream-brand',
        provider: 'x',
        providerPostId: `post-${Date.now()}`,
        author: {
          name: 'Alex Rivera',
          handle: '@arivera_tech',
          followersCount: 14200,
          isVerified: true,
        },
        content: sampleText,
        url: 'https://x.com/arivera_tech/status/1928472',
        sentiment: aiResult.content.sentiment,
        sentimentScore: aiResult.content.score,
        matchedKeywords: ['voxera'],
        engagement: { likes: 142, shares: 38, replies: 19 },
        publishedAt: new Date(Date.now() - 1000 * 60 * 15),
      });

      matches = [created];
    }

    return matches.map((m) => ({
      id: m._id.toString(),
      queryId: m.queryId,
      provider: m.provider,
      providerPostId: m.providerPostId,
      author: m.author,
      content: m.content,
      url: m.url,
      sentiment: m.sentiment,
      sentimentScore: m.sentimentScore,
      matchedKeywords: m.matchedKeywords,
      engagement: m.engagement,
      publishedAt: m.publishedAt.toISOString(),
    }));
  }

  public async listAlerts(organizationId: string, workspaceId: string) {
    let alerts = await ListeningAlertRuleModel.find({
      organizationId,
      workspaceId,
      deletedAt: null,
    }).sort({ createdAt: -1 });

    if (alerts.length === 0) {
      const created = await ListeningAlertRuleModel.create({
        organizationId,
        workspaceId,
        queryId: 'stream-brand',
        name: 'Negative Sentiment Escalation Spike',
        thresholdType: 'negative_sentiment_spike',
        thresholdValue: 15,
        evaluationWindowMinutes: 60,
        channels: ['in_app', 'email'],
        enabled: true,
      });
      alerts = [created];
    }

    return alerts.map((a) => ({
      id: a._id.toString(),
      queryId: a.queryId,
      name: a.name,
      thresholdType: a.thresholdType,
      thresholdValue: a.thresholdValue,
      evaluationWindowMinutes: a.evaluationWindowMinutes,
      channels: a.channels,
      enabled: a.enabled,
    }));
  }

  public async createAlert(
    organizationId: string,
    workspaceId: string,
    data: any
  ) {
    const alert = await ListeningAlertRuleModel.create({
      ...data,
      organizationId,
      workspaceId,
    });

    return {
      id: alert._id.toString(),
      queryId: alert.queryId,
      name: alert.name,
      thresholdType: alert.thresholdType,
      thresholdValue: alert.thresholdValue,
      evaluationWindowMinutes: alert.evaluationWindowMinutes,
      channels: alert.channels,
      enabled: alert.enabled,
    };
  }
}
