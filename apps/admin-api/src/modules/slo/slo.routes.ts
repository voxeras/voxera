import { Router } from 'express';
import { z } from 'zod';
import { badRequest, ok, recordStaffAction, route } from '@voxera/staff-auth';
import { monthOf, previousMonth, sloCsv, SLOS } from './compute';
import type { SloService } from './slo.service';

const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Expected YYYY-MM');

/** SLO report: live for any month (month-to-date for the current one), plus saved monthly reports. */
export function sloRoutes(slo: SloService): Router {
  const router = Router();

  router.get('/definitions', route(async (_req, res) => ok(res, SLOS)));

  router.get('/saved', route(async (_req, res) => ok(res, await slo.saved())));

  router.get(
    '/report',
    route(async (req, res) => {
      const month = monthSchema.parse(req.query.month ?? monthOf(new Date()));
      ok(res, await slo.compute(month));
    })
  );

  router.get(
    '/report.csv',
    route(async (req, res) => {
      const month = monthSchema.parse(req.query.month ?? previousMonth(new Date()));
      const report = await slo.compute(month);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="slo-report-${month}.csv"`);
      res.send(sloCsv(month, report.results));
    })
  );

  /** Recompute and save a finished month (for example after fixing data). */
  router.post(
    '/saved/:month',
    route(async (req, res) => {
      const month = monthSchema.parse(req.params.month);
      if (month >= monthOf(new Date())) throw badRequest('Only finished months can be saved');
      const report = await slo.save(month);
      await recordStaffAction(req, 'admin', { action: 'slo.report.save', targetType: 'slo_report', targetId: month, metadata: {} });
      ok(res, report);
    })
  );

  return router;
}
