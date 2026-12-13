import { ListeningQueryModel } from '@voxera/db/models/listening-query.model';
import { ListeningMatchModel } from '@voxera/db/models/listening-match.model';
import { ListeningAlertRuleModel } from '@voxera/db/models/listening-alert-rule.model';
import { WorkspaceModel } from '@voxera/db/models/workspace.model';
import { SocialConversationModel } from '@voxera/db/models/social-conversation.model';
import { SocialMessageModel } from '@voxera/db/models/social-message.model';
import { notifyListeningSpike } from '../integrations/publish-notifier';
import { enqueueAutomations } from '../automations/automation-runner';
import { evaluateRelativeSpike } from './listening-insights';
import { AiService } from '../ai/ai.service';
import { enqueueJob } from '../../common/services/job-queue';
import { QUEUE_NAMES } from '@voxera/constants';
import { NotFoundError } from '../../common/errors';
import { recordVendorOutcome } from '../../common/vendors';
import { searchOfficialAndPartner } from './listening-search';
import type { SocialProviderType } from '@voxera/types';

function presentStream(s: {
  _id: { toString(): string };
  name: string;
  description?: string;
  keywords: string[];
  excludedKeywords?: string[];
  matchTypes?: string[];
  languages?: string[];
  providers: string[];
  enabled: boolean;
  note?: string | null;
  lastIngestedAt?: Date | null;
  createdAt: Date;
}, extras?: { mentionsCount?: number; positivePct?: number; negativePct?: number }) {
  const id = s._id.toString();
  return {
    id,
    streamId: id,
    queryId: id,
    name: s.name,
    description: s.description,
    keywords: s.keywords,
    excludedKeywords: s.excludedKeywords || [],
    matchTypes: s.matchTypes,
    languages: s.languages,
    providers: s.providers,
    enabled: s.enabled,
    isActive: s.enabled,
    mentionsCount: extras?.mentionsCount ?? 0,
    positivePct: extras?.positivePct ?? 0,
    negativePct: extras?.negativePct ?? 0,
    note: s.note || null,
    lastIngestedAt: s.lastIngestedAt ? s.lastIngestedAt.toISOString() : null,
    createdAt: s.createdAt.toISOString(),
  };
}

function presentMatch(m: {
  _id: { toString(): string };
  queryId: string;
  provider: string;
  providerPostId: string;
  author: any;
  content: string;
  url?: string;
  sentiment: string;
  sentimentScore: number;
  matchedKeywords: string[];
  engagement: any;
  publishedAt: Date;
}) {
  return {
    id: m._id.toString(),
    streamId: m.queryId,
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
    createdAt: m.publishedAt.toISOString(),
  };
}

function presentAlert(a: {
  _id: { toString(): string };
  queryId: string;
  name: string;
  thresholdType: string;
  thresholdValue: number;
  evaluationWindowMinutes?: number;
  channels: string[];
  enabled: boolean;
  createdAt?: Date;
}, streamName?: string) {
  return {
    id: a._id.toString(),
    streamId: a.queryId,
    queryId: a.queryId,
    streamName: streamName || '',
    name: a.name,
    thresholdType: a.thresholdType,
    thresholdValue: a.thresholdValue,
    evaluationWindowMinutes: a.evaluationWindowMinutes,
    channels: a.channels,
    enabled: a.enabled,
    createdAt: a.createdAt ? a.createdAt.toISOString() : undefined,
  };
}

export class ListeningService {
  public async listStreams(organizationId: string, workspaceId: string) {
    if (!workspaceId) {
      const defaultWs = await WorkspaceModel.findOne({ organizationId, deletedAt: null });
      if (defaultWs) workspaceId = defaultWs._id.toString();
    }
    const streams = await ListeningQueryModel.find({
      organizationId,
      ...(workspaceId ? { workspaceId } : {}),
      deletedAt: null,
    }).sort({ createdAt: -1 });

    const ids = streams.map((s) => s._id.toString());
    const counts = await ListeningMatchModel.aggregate([
      { $match: { organizationId, queryId: { $in: ids }, deletedAt: null } },
      {
        $group: {
          _id: '$queryId',
          total: { $sum: 1 },
          positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'positive'] }, 1, 0] } },
          negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'negative'] }, 1, 0] } },
        },
      },
    ]);
    const byId = new Map(counts.map((row) => [String(row._id), row]));
    return streams.map((s) => {
      const row = byId.get(s._id.toString());
      const total = row?.total || 0;
      return presentStream(s, {
        mentionsCount: total,
        positivePct: total ? Math.round((100 * (row?.positive || 0)) / total) : 0,
        negativePct: total ? Math.round((100 * (row?.negative || 0)) / total) : 0,
      });
    });
  }

  public async getStream(organizationId: string, workspaceId: string, streamId: string) {
    const stream = await ListeningQueryModel.findOne({
      _id: streamId,
      organizationId,
      ...(workspaceId ? { workspaceId } : {}),
      deletedAt: null,
    });
    if (!stream) throw new NotFoundError('Listening stream not found');
    const [total, positive, negative] = await Promise.all([
      ListeningMatchModel.countDocuments({ organizationId, queryId: streamId, deletedAt: null }),
      ListeningMatchModel.countDocuments({ organizationId, queryId: streamId, deletedAt: null, sentiment: 'positive' }),
      ListeningMatchModel.countDocuments({ organizationId, queryId: streamId, deletedAt: null, sentiment: 'negative' }),
    ]);
    return presentStream(stream, {
      mentionsCount: total,
      positivePct: total ? Math.round((100 * positive) / total) : 0,
      negativePct: total ? Math.round((100 * negative) / total) : 0,
    });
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
    const ingested = await ingestStreamSearch(stream);
    return presentStream(stream, { mentionsCount: ingested.written });
  }

  public async ingestStream(organizationId: string, workspaceId: string, streamId: string) {
    const stream = await ListeningQueryModel.findOne({
      _id: streamId,
      organizationId,
      ...(workspaceId ? { workspaceId } : {}),
      deletedAt: null,
    });
    if (!stream) throw new NotFoundError('Listening stream not found');
    const result = await ingestStreamSearch(stream);
    return { ...presentStream(stream), written: result.written, notes: result.notes };
  }

  public async getFeed(
    organizationId: string,
    workspaceId: string,
    filters?: { streamId?: string; queryId?: string; sentiment?: string }
  ) {
    if (!workspaceId) {
      const defaultWs = await WorkspaceModel.findOne({ organizationId, deletedAt: null });
      if (defaultWs) workspaceId = defaultWs._id.toString();
    }
    const query: any = { organizationId, deletedAt: null, irrelevantAt: null };
    if (workspaceId) query.workspaceId = workspaceId;
    const streamId = filters?.streamId || filters?.queryId;
    if (streamId && streamId !== 'all') query.queryId = streamId;
    if (filters?.sentiment && filters.sentiment !== 'all') query.sentiment = filters.sentiment;

    const matches = await ListeningMatchModel.find(query).sort({ publishedAt: -1 }).limit(50);
    return matches.map(presentMatch);
  }

  /**
   * "Not relevant": hides the mention and, for mentions a paid vendor found, counts it against
   * that vendor's quality score in the admin console. `undo` puts it back.
   */
  public async markIrrelevant(organizationId: string, workspaceId: string, matchId: string, userId: string, undo = false) {
    const match = await ListeningMatchModel.findOne({ _id: matchId, organizationId, workspaceId, deletedAt: null }).lean();
    if (!match) throw new NotFoundError('Mention not found');
    const already = Boolean((match as { irrelevantAt?: Date | null }).irrelevantAt);
    if (already === !undo) return { irrelevant: already };
    await ListeningMatchModel.updateOne({ _id: match._id }, { $set: undo ? { irrelevantAt: null, irrelevantBy: null } : { irrelevantAt: new Date(), irrelevantBy: userId } });
    const vendor = (match as { sourceVendor?: string | null }).sourceVendor;
    if (vendor) await recordVendorOutcome(vendor, organizationId, 'mention_irrelevant', undo ? -1 : 1);
    return { irrelevant: !undo };
  }

  public async sendToInbox(
    organizationId: string,
    workspaceId: string,
    matchId: string
  ) {
    const match = await ListeningMatchModel.findOne({
      _id: matchId,
      organizationId,
      deletedAt: null,
    });
    if (!match) throw new NotFoundError('Mention not found');
    // Acting on a vendor's mention is what makes the vendor worth paying for.
    const vendor = (match as { sourceVendor?: string | null }).sourceVendor;
    if (vendor) await recordVendorOutcome(vendor, organizationId, 'mention_used').catch(() => undefined);
    const conversation = await SocialConversationModel.findOneAndUpdate(
      {
        organizationId,
        provider: match.provider,
        providerConversationId: `listening:${match._id.toString()}`,
      },
      {
        $set: {
          workspaceId,
          socialProviderAccountId: 'listening',
          customer: {
            id: match.author?.handle || match._id.toString(),
            name: match.author?.name || 'Someone',
            handle: match.author?.handle || match.provider,
          },
          lastMessageText: match.content.slice(0, 500),
          lastMessageAt: match.publishedAt,
          status: 'open',
          metadata: { source: 'listening', url: match.url, matchId: match._id.toString() },
          deletedAt: null,
        },
        $setOnInsert: {
          organizationId,
          provider: match.provider,
          providerConversationId: `listening:${match._id.toString()}`,
          priority: 'normal',
          unreadCount: 1,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
    try {
      await SocialMessageModel.create({
        organizationId,
        workspaceId,
        conversationId: conversation._id.toString(),
        provider: match.provider,
        providerMessageId: `listening:${match._id.toString()}`,
        direction: 'incoming',
        author: {
          id: match.author?.handle || match._id.toString(),
          name: match.author?.name || 'Someone',
          handle: match.author?.handle || match.provider,
        },
        content: match.content,
        isInternalNote: false,
        sentAt: match.publishedAt,
        deliveryStatus: 'delivered',
      });
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
    }
    return { conversationId: conversation._id.toString() };
  }

  public async listAlerts(organizationId: string, workspaceId: string) {
    const alerts = await ListeningAlertRuleModel.find({
      organizationId,
      workspaceId,
      deletedAt: null,
    }).sort({ createdAt: -1 });
    const streamIds = [...new Set(alerts.map((a) => a.queryId))];
    const streams = await ListeningQueryModel.find({ _id: { $in: streamIds } });
    const names = new Map(streams.map((s) => [s._id.toString(), s.name]));
    return alerts.map((a) => presentAlert(a, names.get(a.queryId)));
  }

  public async createAlert(
    organizationId: string,
    workspaceId: string,
    data: any
  ) {
    const queryId = data.queryId || data.streamId;
    const alert = await ListeningAlertRuleModel.create({
      ...data,
      queryId,
      organizationId,
      workspaceId,
    });
    const stream = await ListeningQueryModel.findById(queryId);
    return presentAlert(alert, stream?.name);
  }
}

export async function ingestStreamSearch(stream: {
  _id: { toString(): string };
  organizationId: string;
  workspaceId: string;
  keywords: string[];
  excludedKeywords?: string[];
  providers: string[];
  note?: string | null;
  lastIngestedAt?: Date | null;
  languages?: string[];
}) {
  const { hits, notes } = await searchOfficialAndPartner({
    organizationId: stream.organizationId,
    keywords: stream.keywords || [],
    providers: stream.providers || [],
    since: stream.lastIngestedAt || null,
    languages: stream.languages,
  });
  let written = 0;
  for (const hit of hits) {
    const saved = await persistListeningHit({
      organizationId: stream.organizationId,
      workspaceId: stream.workspaceId,
      queryId: stream._id.toString(),
      keywords: stream.keywords || [],
      excludedKeywords: stream.excludedKeywords || [],
      hit,
    });
    if (saved) written += 1;
  }
  const note = notes.filter(Boolean).join(' ') || null;
  await ListeningQueryModel.updateOne(
    { _id: stream._id.toString() },
    { $set: { note, lastIngestedAt: new Date() } }
  );
  (stream as { note?: string | null }).note = note;
  if (written > 0) {
    await startListeningWorker({
      organizationId: stream.organizationId,
      workspaceId: stream.workspaceId,
      queryId: stream._id.toString(),
    });
  }
  return { written, notes };
}

export async function ingestAllListeningStreams() {
  const streams = await ListeningQueryModel.find({ enabled: true, deletedAt: null }).limit(50);
  let written = 0;
  for (const stream of streams) {
    const result = await ingestStreamSearch(stream);
    written += result.written;
  }
  return { streams: streams.length, written };
}

async function persistListeningHit(input: {
  organizationId: string;
  workspaceId: string;
  queryId: string;
  keywords: string[];
  excludedKeywords: string[];
  hit: {
    provider: string;
    sourceId: string;
    text: string;
    authorName: string;
    authorHandle: string;
    followersCount?: number;
    url?: string | null;
    publishedAt: Date;
    likes?: number;
    shares?: number;
    replies?: number;
    vendorId?: string | null;
  };
}) {
  const text = input.hit.text.trim();
  if (!text) return false;
  const haystack = text.toLowerCase();
  const excluded = (input.excludedKeywords || []).some((keyword) => keyword && haystack.includes(keyword.toLowerCase()));
  if (excluded) return false;
  const matched = (input.keywords || []).filter((keyword) => keyword && haystack.includes(keyword.toLowerCase()));
  if (matched.length === 0 && input.keywords.length > 0) {
    // Official search already scoped the query; keep the row if the API returned it.
  }
  try {
    await ListeningMatchModel.create({
      organizationId: input.organizationId,
      workspaceId: input.workspaceId,
      queryId: input.queryId,
      provider: input.hit.provider as SocialProviderType,
      providerPostId: `${input.queryId}:${input.hit.sourceId}`,
      author: {
        name: input.hit.authorName || 'Someone',
        handle: input.hit.authorHandle || input.hit.provider,
        followersCount: Number(input.hit.followersCount || 0),
      },
      content: text.slice(0, 2000),
      url: input.hit.url || undefined,
      sentiment: 'unknown',
      sentimentScore: 0,
      matchedKeywords: matched.length ? matched : input.keywords.slice(0, 3),
      engagement: {
        likes: Number(input.hit.likes || 0),
        shares: Number(input.hit.shares || 0),
        replies: Number(input.hit.replies || 0),
      },
      publishedAt: input.hit.publishedAt,
      sourceVendor: input.hit.vendorId || null,
    });
    return true;
  } catch (error: any) {
    if (error?.code === 11000) return false;
    throw error;
  }
}

async function startListeningWorker(payload: {
  organizationId: string;
  workspaceId: string;
  queryId: string;
}) {
  await enqueueJob(QUEUE_NAMES.LISTENING_EVALUATOR, payload, 'evaluate-listening-alerts');
}

function providerWatched(streamProviders: string[], provider: string) {
  const wanted = streamProviders.map((item) => item.toLowerCase());
  const current = provider.toLowerCase();
  if (wanted.includes(current)) return true;
  if ((current === 'facebook' || current === 'instagram') && wanted.includes('meta')) return true;
  if (current === 'x' && wanted.includes('twitter')) return true;
  if (current === 'twitter' && wanted.includes('x')) return true;
  return false;
}

export async function recordListeningMatches(input: {
  organizationId: string;
  workspaceId: string;
  provider: string;
  sourceId: string;
  text: string;
  authorName: string;
  authorHandle: string;
  followersCount?: number;
  publishedAt: Date;
  url?: string | null;
}) {
  const text = input.text.trim();
  if (!text || !input.workspaceId) return;
  const streams = await ListeningQueryModel.find({
    organizationId: input.organizationId,
    workspaceId: input.workspaceId,
    enabled: true,
    deletedAt: null,
  });
  const haystack = text.toLowerCase();
  for (const stream of streams) {
    if (!providerWatched(stream.providers || [], input.provider)) continue;
    const excluded = (stream.excludedKeywords || []).some((keyword) => keyword && haystack.includes(keyword.toLowerCase()));
    if (excluded) continue;
    const matched = (stream.keywords || []).filter((keyword) => keyword && haystack.includes(keyword.toLowerCase()));
    if (matched.length === 0) continue;
    try {
      await ListeningMatchModel.create({
        organizationId: input.organizationId,
        workspaceId: input.workspaceId,
        queryId: stream._id.toString(),
        provider: input.provider as SocialProviderType,
        providerPostId: `${stream._id.toString()}:${input.sourceId}`,
        author: {
          name: input.authorName || 'Someone',
          handle: input.authorHandle || input.provider,
          followersCount: Number((input as { followersCount?: number }).followersCount || 0),
        },
        content: text.slice(0, 2000),
        url: input.url || undefined,
        sentiment: 'unknown',
        sentimentScore: 0,
        matchedKeywords: matched,
        engagement: { likes: 0, shares: 0, replies: 0 },
        publishedAt: input.publishedAt,
      });
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
    }
  }
  const wrote = await ListeningMatchModel.exists({
    organizationId: input.organizationId,
    workspaceId: input.workspaceId,
    providerPostId: { $regex: `:${input.sourceId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$` },
    deletedAt: null,
  });
  if (wrote) {
    await startListeningWorker({
      organizationId: input.organizationId,
      workspaceId: input.workspaceId,
      queryId: 'ingest',
    });
  }
}

const SENTIMENTS = ['positive', 'neutral', 'negative', 'mixed'] as const;

export async function applyCommentSentiment(input: {
  organizationId: string;
  userId: string;
  sourceId: string;
  text: string;
}) {
  if (!input.userId || !input.text.trim()) return;
  try {
    const result = await new AiService().classifySentiment(input.organizationId, input.userId, input.text);
    const sentiment = SENTIMENTS.includes(result.sentiment) ? result.sentiment : 'unknown';
    const escaped = input.sourceId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    await ListeningMatchModel.updateMany(
      {
        organizationId: input.organizationId,
        deletedAt: null,
        providerPostId: { $regex: `:${escaped}$` },
      },
      { $set: { sentiment, sentimentScore: Number(result.score || 0) } }
    );
  } catch {
    // A failed classification leaves the match unknown and does not change the comment.
  }
}

export async function evaluateListeningAlerts() {
  const rules = await ListeningAlertRuleModel.find({ enabled: true, deletedAt: null });
  let sent = 0;
  for (const rule of rules) {
    const windowMs = Math.max(1, rule.evaluationWindowMinutes || 60) * 60 * 1000;
    if (rule.lastTriggeredAt && Date.now() - new Date(rule.lastTriggeredAt).getTime() < windowMs) continue;
    const since = new Date(Date.now() - windowMs);
    const base = {
      organizationId: rule.organizationId,
      workspaceId: rule.workspaceId,
      queryId: rule.queryId,
      deletedAt: null,
      publishedAt: { $gte: since },
    };
    let sentence = '';
    if (rule.thresholdType === 'relative_spike') {
      const r = await evaluateRelativeSpike(rule);
      if (!r.spike) continue;
      sentence = `Unusual volume: ${rule.name} has ${r.current} mentions in the last ${rule.evaluationWindowMinutes || 60} minutes, against about ${r.average} usually.`;
    } else if (rule.thresholdType === 'volume_spike') {
      const count = await ListeningMatchModel.countDocuments(base);
      if (count < rule.thresholdValue) continue;
      sentence = `Listening spike: ${rule.name} reached ${count} mentions.`;
    } else if (rule.thresholdType === 'negative_sentiment_spike') {
      const count = await ListeningMatchModel.countDocuments({ ...base, sentiment: 'negative' });
      if (count < rule.thresholdValue) continue;
      sentence = `Listening spike: ${rule.name} reached ${count} negative mentions.`;
    } else {
      const match = await ListeningMatchModel.findOne({
        ...base,
        'author.followersCount': { $gte: rule.thresholdValue },
      }).sort({ publishedAt: -1 });
      if (!match) continue;
      sentence = `Listening spike: ${rule.name} was mentioned by ${match.author?.name || 'an account'} with ${match.author?.followersCount || 0} followers.`;
    }
    await notifyListeningSpike({
      organizationId: rule.organizationId,
      workspaceId: rule.workspaceId,
      sentence,
    });
    void enqueueAutomations({
      trigger: 'listening.alert_triggered',
      organizationId: rule.organizationId,
      workspaceId: rule.workspaceId,
      text: sentence,
      title: rule.name,
    }).catch(() => undefined);
    rule.lastTriggeredAt = new Date();
    await rule.save();
    sent += 1;
  }
  return { sent };
}
