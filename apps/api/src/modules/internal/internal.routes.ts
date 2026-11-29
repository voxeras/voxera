import { Router, Request, Response, NextFunction } from 'express';
import { requireInternalWorker } from '../../common/middleware/internal-worker';
import { publishingService } from '../publishing/publishing.service';
import { publicationSchedulerService } from '../publishing/publication-scheduler.service';
import { inboxIngestService } from '../inbox/inbox-ingest.service';
import { insightsService } from '../analytics/insights.service';
import { youtubeService } from '../youtube/youtube.service';
import { remindPendingApprovals } from '../integrations/publish-notifier';
import { evaluateListeningAlerts, ingestAllListeningStreams } from '../listening/listening.service';
import { competitorIntelligenceService } from '../analytics/competitor-intelligence.service';
import { sendDueReportSchedules } from '../reports/report-schedule.runner';
import { generateScheduledReport } from '../reports/report-generate.service';
import { runAutomations } from '../automations/automation-runner';
import { processPrivacyExport } from '../privacy/privacy-export.service';
import { runDueDeletions } from '../privacy/deletion-runner';
import { reviewService } from '../reviews/review.service';
import { adsService } from '../ads/ads.service';
import { videoEditService } from '../media/video-edit.service';
import { vendorTick } from '../../common/vendors/maintenance';
import { checkSlaBreaches } from '../inbox-automation/inbox-automation.service';
import { checkChatbotTimeouts } from '../inbox-automation/chatbot.service';
import { runWeeklyDigests } from '../listening/listening-insights';
import { remindDueConversations } from '../inbox/due-reminder';
import { fillQueueSlots } from '../publishing/queue.service';
import { ingestRssFeeds } from '../publishing/rss.service';

const router: Router = Router();

router.use(requireInternalWorker);

router.post(
  '/publications/:publicationId/execute',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await publishingService.executePublish(req.params.publicationId, {
        correlationId: String(req.headers['x-request-id'] || `worker_${Date.now()}`),
        actorId: null,
      });
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/engagement/process-webhooks',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await inboxIngestService.processPendingWebhookEvents();
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/engagement/sync-inbox-and-insights',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const comments = await inboxIngestService.syncProviderComments([
        'youtube',
        'facebook',
        'instagram',
        'meta',
        'linkedin',
        'threads',
        'tiktok',
        'bluesky',
        'reddit',
        'google_business',
        'mastodon',
        'telegram',
      ]);
      const reminders = await remindPendingApprovals();
      const listeningSearch = await ingestAllListeningStreams();
      const listening = await evaluateListeningAlerts();
      const reports = await sendDueReportSchedules();
      const due = await remindDueConversations();
      const rss = await ingestRssFeeds();
      const queue = await fillQueueSlots();
      const insights = await insightsService.refreshLatestForConnectedAccounts();
      const reporting = await youtubeService.syncAllReportingJobs();
      const competitors = await competitorIntelligenceService.snapshotAll();
      res.json({ success: true, data: { comments, reminders, listeningSearch, listening, reports, due, rss, queue, insights, reporting, competitors } });
    } catch (error) {
      next(error);
    }
  }
);

// Weekly listening digests (runs daily; each stream gets one a week).
router.post('/listening/weekly-digests', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: await runWeeklyDigests() });
  } catch (error) {
    next(error);
  }
});

// Alerts on conversations past their reply-time target.
router.post('/inbox/sla-check', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [sla, chatbots] = await Promise.all([checkSlaBreaches(), checkChatbotTimeouts()]);
    res.json({ success: true, data: { ...sla, chatbotHandoffs: chatbots.handed } });
  } catch (error) {
    next(error);
  }
});

// Vendors: scheduled on/off switches every minute; budget alerts and scores every 15 minutes.
router.post('/vendors/tick', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: await vendorTick() });
  } catch (error) {
    next(error);
  }
});

// Video trims: the worker claims one job at a time and reports back.
router.post('/media/video-edits/claim', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: await videoEditService.claim() });
  } catch (error) {
    next(error);
  }
});

router.post('/media/video-edits/:id/complete', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const b = (req.body || {}) as Record<string, unknown>;
    res.json({
      success: true,
      data: await videoEditService.complete(String(req.params.id), {
        ok: b.ok === true,
        sizeBytes: Number(b.sizeBytes) || undefined,
        durationMs: Number(b.durationMs) || undefined,
        width: Number(b.width) || undefined,
        height: Number(b.height) || undefined,
        checksum: typeof b.checksum === 'string' ? b.checksum.slice(0, 128) : undefined,
        error: typeof b.error === 'string' ? b.error : undefined,
      }),
    });
  } catch (error) {
    next(error);
  }
});

// Refreshes spend and results for running and recent ad campaigns.
router.post('/ads/sync-insights', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: await adsService.syncAllInsights() });
  } catch (error) {
    next(error);
  }
});

// Pulls new Google Business and Facebook reviews, alerting workspaces about low ratings.
router.post('/reviews/sync', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: await reviewService.syncAll() });
  } catch (error) {
    next(error);
  }
});

// Carries out account deletions after their grace period and purges organizations deleted 30+ days ago.
router.post('/privacy/run-deletions', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: await runDueDeletions() });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/publications/dispatch-due',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      await publicationSchedulerService.recoverStaleClaims();
      const claimed = await publicationSchedulerService.claimDuePublications(
        25,
        `scheduler-${process.pid}`
      );

      const results = [];
      for (const publication of claimed) {
        try {
          const executed = await publishingService.executePublish(publication._id.toString(), {
            correlationId: `sched_${publication._id.toString()}`,
            actorId: null,
          });
          results.push({
            publicationId: publication._id.toString(),
            success: executed.success,
          });
        } catch (error: any) {
          results.push({
            publicationId: publication._id.toString(),
            success: false,
            error: error.message,
          });
        }
      }

      res.json({ success: true, data: { claimed: claimed.length, results } });
    } catch (error) {
      next(error);
    }
  }
);

router.post('/reports/generate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await generateScheduledReport(req.body);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.post('/automations/run', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await runAutomations(req.body);
    res.json({ success: true, data: { ran: true } });
  } catch (error) {
    next(error);
  }
});

router.post('/listening/evaluate', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await evaluateListeningAlerts();
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.post('/privacy/exports/:exportId/process', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await processPrivacyExport(req.params.exportId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

export default router;
