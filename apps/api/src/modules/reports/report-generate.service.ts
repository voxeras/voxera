import { ReportModel } from '../../database/models/report.model';
import { ReportScheduleModel } from '../../database/models/report-schedule.model';
import { PublicationModel } from '../../database/models/publication.model';
import { AnalyticsAggregateModel } from '../../database/models/analytics-aggregate.model';
import { storageService } from '../../common/services/storage.service';
import { emailService } from '../auth/email/email.service';
import { getPublicBranding, brandColor } from '../organizations/branding.service';
import { renderReportCsv, renderReportPdf } from './report-pdf';

function dateRangeStart(range?: string) {
  const days = Number(/^(\d+)d$/.exec(range || '')?.[1] || 30);
  return new Date(Date.now() - days * 86400000);
}

function metricFrom(metrics: Record<string, unknown>, key: string) {
  const value = Number(metrics[key]);
  return Number.isFinite(value) ? value : 0;
}

export async function generateScheduledReport(input: {
  organizationId: string;
  workspaceId: string;
  reportId: string;
  scheduleId?: string;
  recipients: string[];
  format: string;
}) {
  const report = await ReportModel.findOne({
    _id: input.reportId,
    organizationId: input.organizationId,
    deletedAt: null,
  });
  if (!report) throw new Error('Report not found');

  const since = dateRangeStart(report.dateRange);
  const pubQuery: Record<string, unknown> = {
    organizationId: input.organizationId,
    status: 'published',
    deletedAt: null,
    publishedAt: { $gte: since },
  };
  if (input.workspaceId) pubQuery.workspaceId = input.workspaceId;
  const publications = await PublicationModel.find(pubQuery).sort({ publishedAt: -1 }).limit(200);
  const aggregateQuery: Record<string, unknown> = { organizationId: input.organizationId, deletedAt: null };
  if (input.workspaceId) aggregateQuery.workspaceId = input.workspaceId;
  const aggregates = await AnalyticsAggregateModel.find(aggregateQuery).sort({ periodKey: 1 }).limit(30);

  let impressions = 0;
  let engagements = 0;
  let reach = 0;
  const topPosts = publications.map((publication) => {
    const metrics = ((publication.publicationMetadata as any)?.metrics || {}) as Record<string, unknown>;
    const postImpressions = metricFrom(metrics, 'impressions');
    const postEngagements = metricFrom(metrics, 'engagements');
    impressions += postImpressions;
    engagements += postEngagements;
    reach += metricFrom(metrics, 'reach');
    return {
      id: publication._id.toString(),
      text: (publication.content?.text || '').slice(0, 120),
      provider: publication.provider,
      publishedAt: publication.publishedAt?.toISOString() || null,
      impressions: postImpressions,
      engagements: postEngagements,
    };
  });

  const timeline = {
    categories: aggregates.map((row) => row.periodKey).filter(Boolean),
    impressions: aggregates.map((row) => row.impressions || 0),
    engagements: aggregates.map((row) => row.engagements || 0),
  };

  const filled = (report.sections || []).map((section) => ({
    id: section.id,
    title: section.title,
    description: section.description,
    blocks: (section.blocks || []).map((block) => {
      const config = { ...(block.config || {}) } as Record<string, unknown>;
      if (block.type === 'metric') {
        const label = String(config.metricLabel || block.title || '').toLowerCase();
        const value = label.includes('engage')
          ? engagements
          : label.includes('reach')
            ? reach
            : label.includes('post')
              ? publications.length
              : impressions;
        config.metricValue = value;
      }
      if (block.type === 'table') {
        config.tableHeaders = ['Post', 'Network', 'Impressions', 'Engagements'];
        config.tableRows = topPosts.slice(0, 10).map((post) => [
          post.text || 'Untitled',
          post.provider,
          post.impressions,
          post.engagements,
        ]);
      }
      if (block.type === 'chart') {
        config.chartData = timeline;
      }
      return { id: block.id, type: block.type, title: block.title, config };
    }),
  }));

  const payload = {
    title: report.title,
    description: report.description || '',
    generatedAt: new Date().toISOString(),
    dateRange: report.dateRange,
    totals: { impressions, engagements, reach, postsPublished: publications.length },
    timeline,
    posts: topPosts,
    sections: filled,
  };

  if (!storageService.isConfigured()) {
    throw new Error('File storage is not configured.');
  }

  const format = (input.format || 'json').toLowerCase();
  let body: Buffer;
  let ext: string;
  let contentType: string;
  if (format === 'pdf') {
    const branding = await getPublicBranding(input.organizationId);
    body = await renderReportPdf(payload, {
      organizationName: branding.name,
      accentColor: brandColor(branding),
      poweredBy: branding.showPoweredBy,
    });
    ext = 'pdf';
    contentType = 'application/pdf';
  } else if (format === 'csv') {
    body = renderReportCsv(payload);
    ext = 'csv';
    contentType = 'text/csv';
  } else {
    body = Buffer.from(JSON.stringify(payload, null, 2), 'utf8');
    ext = 'json';
    contentType = 'application/json';
  }
  const storageKey = storageService.generateStorageKey(
    input.organizationId,
    input.workspaceId || 'org',
    `report-${report._id.toString()}.${ext}`
  );
  const uploaded = await storageService.uploadObject(storageKey, body, contentType);
  const recipients = (input.recipients || []).filter((email) => email.includes('@'));
  const sections = filled.map((section) => section.title).filter(Boolean);
  for (const email of recipients) {
    await emailService
      .sendScheduledReportEmail(
        email,
        report.title,
        report.description || '',
        sections,
        format,
        uploaded.url
      )
      .catch(() => undefined);
  }

  if (input.scheduleId) {
    await ReportScheduleModel.updateOne(
      { _id: input.scheduleId, organizationId: input.organizationId },
      { $set: { lastRunAt: new Date() } }
    );
  }

  return { downloadUrl: uploaded.url, fileSizeBytes: uploaded.bytes, sections: filled.length };
}
