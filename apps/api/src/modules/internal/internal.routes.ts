import { Router, Request, Response, NextFunction } from 'express';
import { requireInternalWorker } from '../../common/middleware/internal-worker';
import { publishingService } from '../publishing/publishing.service';
import { publicationSchedulerService } from '../publishing/publication-scheduler.service';
import { inboxIngestService } from '../inbox/inbox-ingest.service';
import { insightsService } from '../analytics/insights.service';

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
      const comments = await inboxIngestService.syncProviderComments(['youtube']);
      const insights = await insightsService.refreshLatestForConnectedAccounts();
      res.json({ success: true, data: { comments, insights } });
    } catch (error) {
      next(error);
    }
  }
);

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

export default router;
