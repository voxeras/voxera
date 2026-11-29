import { Router, type Request } from 'express';
import { z } from 'zod';
import { ok, recordStaffAction, requireRole, route } from '@voxera/staff-auth';
import { StaffAuditLogModel } from '@voxera/db/models/staff-audit-log.model';
import { vendorService, type StaffActor } from './vendor.service';

const objectId = z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid id');
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour time like 22:00');
const timezone = z.string().refine((tz) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}, 'Unknown time zone');

const controlSchema = z.object({
  enabled: z.boolean().optional(),
  priority: z.number().int().min(0).max(1000).optional(),
  rollout: z
    .object({
      mode: z.enum(['all', 'plans', 'orgs']),
      plans: z.array(z.enum(['free', 'pro', 'business', 'enterprise'])).max(4).default([]),
      organizationIds: z.array(objectId).max(500).default([]),
    })
    .optional(),
  window: z.object({ enabled: z.boolean(), start: hhmm, end: hhmm, timezone }).optional(),
  unitCostsUsd: z.record(z.string().max(40), z.number().min(0).max(1000)).optional(),
});

const invoiceSchema = z.object({
  number: z.string().trim().min(1).max(80),
  periodStart: z.coerce.date(),
  periodEnd: z.coerce.date(),
  amount: z.number().min(0).max(10_000_000),
  currency: z.string().trim().length(3).toUpperCase().default('USD'),
  amountUsd: z.number().min(0).max(10_000_000),
  dueDate: z.coerce.date(),
  documentUrl: z.string().url().or(z.literal('')).default(''),
  notes: z.string().max(2000).default(''),
});

const actor = (req: Request): StaffActor => ({ id: req.staff!.id, email: req.staff!.email, roles: req.staff!.roles });
const vendorParam = (req: Request) => z.string().regex(/^[a-z_]{1,40}$/).parse(req.params.vendorId);

/** Notifies the customer API so a change applies at once instead of within 15 seconds. */
export type PublishVendorChange = () => Promise<void>;

/**
 * Vendors: on/off and schedules (engineers), keys (engineers), budgets, contracts and bills
 * (finance), approvals (a second engineer or finance person), and read access for sales and
 * support. Every change is in the staff audit log.
 */
export function vendorRoutes(publish: PublishVendorChange = async () => undefined): Router {
  const router = Router();
  const audit = (req: Request, action: string, vendorId: string, metadata: Record<string, unknown> = {}) =>
    recordStaffAction(req, 'admin', { action: `vendor.${action}`, targetType: 'vendor', targetId: vendorId, metadata });

  router.get('/', route(async (_req, res) => ok(res, await vendorService.list())));
  router.get('/attention', route(async (_req, res) => ok(res, await vendorService.attention())));
  router.get('/invoices', route(async (_req, res) => ok(res, await vendorService.listInvoices())));

  router.patch(
    '/invoices/:invoiceId',
    requireRole('finance'),
    route(async (req, res) => {
      const body = z
        .object({ status: z.enum(['pending', 'paid', 'disputed']).optional(), notes: z.string().max(2000).optional(), documentUrl: z.string().url().or(z.literal('')).optional(), paidAt: z.coerce.date().optional() })
        .parse(req.body);
      const inv = await vendorService.updateInvoice(objectId.parse(req.params.invoiceId), actor(req), body);
      await audit(req, 'invoice.update', inv.vendorId, { invoice: inv.number, status: body.status });
      ok(res, inv);
    })
  );

  router.get('/:vendorId', route(async (req, res) => ok(res, await vendorService.get(vendorParam(req)))));
  router.get('/:vendorId/usage', route(async (req, res) => ok(res, await vendorService.usage(vendorParam(req), z.coerce.number().int().min(7).max(90).default(30).parse(req.query.days)))));
  router.get('/:vendorId/value', route(async (req, res) => ok(res, await vendorService.value(vendorParam(req)))));
  // Every change to this vendor, from the staff audit log.
  router.get(
    '/:vendorId/history',
    route(async (req, res) => {
      const vendorId = vendorParam(req);
      ok(res, await StaffAuditLogModel.find({ targetType: 'vendor', targetId: vendorId }).sort({ createdAt: -1 }).limit(100).lean());
    })
  );
  router.get('/:vendorId/invoices', route(async (req, res) => ok(res, await vendorService.listInvoices(vendorParam(req)))));
  router.get('/:vendorId/reported-usage', route(async (req, res) => ok(res, await vendorService.reportedUsage(vendorParam(req)))));

  router.put(
    '/:vendorId/control',
    requireRole('engineer'),
    route(async (req, res) => {
      const vendorId = vendorParam(req);
      const body = controlSchema.parse(req.body);
      const result = await vendorService.updateControl(vendorId, actor(req), body);
      await audit(req, result.needsApproval ? 'enable.requested' : 'control.update', vendorId, body);
      await publish();
      ok(res, result);
    })
  );

  router.post(
    '/:vendorId/approve',
    requireRole('engineer', 'finance'),
    route(async (req, res) => {
      const vendorId = vendorParam(req);
      const result = await vendorService.approve(vendorId, actor(req));
      await audit(req, `${result.approved}.approved`, vendorId);
      await publish();
      ok(res, result);
    })
  );

  router.post(
    '/:vendorId/reject',
    requireRole('engineer', 'finance'),
    route(async (req, res) => {
      const vendorId = vendorParam(req);
      const result = await vendorService.reject(vendorId, actor(req));
      await audit(req, 'approval.rejected', vendorId);
      ok(res, result);
    })
  );

  router.post(
    '/:vendorId/schedules',
    requireRole('engineer'),
    route(async (req, res) => {
      const vendorId = vendorParam(req);
      const body = z.object({ action: z.enum(['on', 'off']), at: z.coerce.date(), note: z.string().max(200).default('') }).parse(req.body);
      const cfg = await vendorService.addSchedule(vendorId, actor(req), body);
      await audit(req, 'schedule.add', vendorId, { action: body.action, at: body.at.toISOString() });
      ok(res, cfg, 201);
    })
  );

  router.post(
    '/:vendorId/schedules/:scheduleId/approve',
    requireRole('engineer', 'finance'),
    route(async (req, res) => {
      const vendorId = vendorParam(req);
      const cfg = await vendorService.approveSchedule(vendorId, actor(req), objectId.parse(req.params.scheduleId));
      await audit(req, 'schedule.approved', vendorId, { scheduleId: req.params.scheduleId });
      ok(res, cfg);
    })
  );

  router.delete(
    '/:vendorId/schedules/:scheduleId',
    requireRole('engineer'),
    route(async (req, res) => {
      const vendorId = vendorParam(req);
      const cfg = await vendorService.deleteSchedule(vendorId, actor(req), objectId.parse(req.params.scheduleId));
      await audit(req, 'schedule.delete', vendorId, { scheduleId: req.params.scheduleId });
      ok(res, cfg);
    })
  );

  router.put(
    '/:vendorId/keys',
    requireRole('engineer'),
    route(async (req, res) => {
      const vendorId = vendorParam(req);
      const fields = z.record(z.string().max(40), z.string().max(20_000)).parse(req.body?.fields || {});
      const result = await vendorService.setKeys(vendorId, actor(req), fields);
      // Never log the values, only which fields changed.
      await audit(req, 'keys.update', vendorId, { fields: result.changed });
      await publish();
      ok(res, result);
    })
  );

  router.put(
    '/:vendorId/budget',
    requireRole('finance'),
    route(async (req, res) => {
      const vendorId = vendorParam(req);
      const body = z.object({ monthlyBudgetUsd: z.number().min(0).max(10_000_000).nullable(), hardCap: z.boolean().optional() }).parse(req.body);
      const result = await vendorService.setBudget(vendorId, actor(req), body);
      await audit(req, result.needsApproval ? 'budget.requested' : 'budget.update', vendorId, body);
      await publish();
      ok(res, result);
    })
  );

  router.put(
    '/:vendorId/contract',
    requireRole('finance'),
    route(async (req, res) => {
      const vendorId = vendorParam(req);
      const body = z
        .object({
          plan: z.string().max(120).default(''),
          startDate: z.coerce.date().nullable().default(null),
          renewalDate: z.coerce.date().nullable().default(null),
          noticeDays: z.number().int().min(0).max(365).nullable().default(null),
          priceLockUntil: z.coerce.date().nullable().default(null),
          accountManager: z.string().max(200).default(''),
          portalUrl: z.string().url().or(z.literal('')).default(''),
          currency: z.string().trim().length(3).toUpperCase().default('USD'),
        })
        .parse(req.body);
      const cfg = await vendorService.setContract(vendorId, actor(req), body);
      await audit(req, 'contract.update', vendorId, { renewalDate: body.renewalDate, plan: body.plan });
      ok(res, cfg);
    })
  );

  router.post(
    '/:vendorId/invoices',
    requireRole('finance'),
    route(async (req, res) => {
      const vendorId = vendorParam(req);
      const body = invoiceSchema.parse(req.body);
      const inv = await vendorService.createInvoice(vendorId, actor(req), body);
      await audit(req, 'invoice.create', vendorId, { invoice: body.number, amount: body.amount, currency: body.currency });
      ok(res, inv, 201);
    })
  );

  router.put(
    '/:vendorId/rating',
    requireRole('engineer', 'finance'),
    route(async (req, res) => {
      const vendorId = vendorParam(req);
      const body = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/), rating: z.number().int().min(1).max(5), note: z.string().max(2000).default('') }).parse(req.body);
      const result = await vendorService.rate(vendorId, actor(req), body);
      await audit(req, 'rating.update', vendorId, { month: body.month, rating: body.rating });
      ok(res, result);
    })
  );

  return router;
}
