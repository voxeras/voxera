import { Router } from 'express';
import { z } from 'zod';
import { ok, recordStaffAction, route } from '@voxera/staff-auth';
import type { QueueService } from './queue.service';

export function queueRoutes(queues: QueueService): Router {
  const router = Router();

  router.get('/', route(async (_req, res) => ok(res, await queues.stats())));
  router.get('/stuck', route(async (_req, res) => ok(res, await queues.stuck())));

  router.get(
    '/failed',
    route(async (req, res) => {
      const q = z
        .object({ queue: z.string().optional(), start: z.coerce.number().int().min(0).default(0), limit: z.coerce.number().int().default(50) })
        .parse(req.query);
      ok(res, await queues.failed(q.queue || undefined, q.start, q.limit));
    })
  );

  router.get('/:queue/jobs/:jobId', route(async (req, res) => ok(res, await queues.job(req.params.queue!, req.params.jobId!))));

  router.post(
    '/:queue/jobs/:jobId/retry',
    route(async (req, res) => {
      await queues.retry(req.params.queue!, req.params.jobId!);
      await recordStaffAction(req, 'admin', { action: 'queue.job.retry', targetType: 'job', targetId: `${req.params.queue}/${req.params.jobId}` });
      ok(res, { retried: true });
    })
  );

  router.delete(
    '/:queue/jobs/:jobId',
    route(async (req, res) => {
      await queues.discard(req.params.queue!, req.params.jobId!);
      await recordStaffAction(req, 'admin', { action: 'queue.job.discard', targetType: 'job', targetId: `${req.params.queue}/${req.params.jobId}` });
      ok(res, { discarded: true });
    })
  );

  router.post(
    '/:queue/retry-failed',
    route(async (req, res) => {
      const { max } = z.object({ max: z.number().int().min(1).max(1000).default(100) }).parse(req.body || {});
      const retried = await queues.retryAll(req.params.queue!, max);
      await recordStaffAction(req, 'admin', { action: 'queue.retry_failed', targetType: 'queue', targetId: req.params.queue, metadata: { retried } });
      ok(res, { retried });
    })
  );

  router.post(
    '/:queue/:state(pause|resume)',
    route(async (req, res) => {
      const paused = req.params.state === 'pause';
      await queues.setPaused(req.params.queue!, paused);
      await recordStaffAction(req, 'admin', { action: paused ? 'queue.pause' : 'queue.resume', targetType: 'queue', targetId: req.params.queue });
      ok(res, { paused });
    })
  );

  return router;
}
