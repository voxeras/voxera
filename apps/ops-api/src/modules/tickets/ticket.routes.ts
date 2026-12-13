import { Router } from 'express';
import { z } from 'zod';
import { SupportTicketModel, TICKET_PRIORITIES, TICKET_STATUSES } from '@voxera/db/models/support-ticket.model';
import { StaffUserModel } from '@voxera/db/models/staff-user.model';
import { OrganizationModel } from '@voxera/db/models/organization.model';
import { badRequest, hasAnyRole, notFound, ok, recordStaffAction, requireRole, route } from '@voxera/staff-auth';
import { objectId, pageMeta, pageQuery } from '../../lib';
import { PLAN_SUPPORT_TIER, SUPPORT_TIERS, type SupportPriority } from '@voxera/constants';
import { buildSlaReport, NOTHING_DUE, planForOrganization, slaFields, slaReportCsv, slaState } from './sla';


/** 2026-11-29 10:08 UTC */
const utc = (d: Date) => `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`;

/** The next deadline that still matters: the first reply until it's sent, then resolution. */
function nextDueAt(t: { status: string; firstRespondedAt?: Date | null; firstResponseDueAt?: Date | null; resolutionDueAt?: Date | null }) {
  if (t.status === 'resolved') return NOTHING_DUE;
  if (!t.firstRespondedAt && t.firstResponseDueAt) return t.firstResponseDueAt;
  return t.resolutionDueAt || NOTHING_DUE;
}

const createSchema = z.object({
  subject: z.string().trim().min(1).max(200),
  description: z.string().max(10000).optional(),
  organizationId: objectId.optional(),
  contactEmail: z.string().email().optional(),
  /** Defaults to the customer's support tier (Enterprise tickets start high). */
  priority: z.enum(TICKET_PRIORITIES).optional(),
});

const updateSchema = z.object({
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  /** Staff id, or null to unassign. */
  assigneeStaffId: objectId.nullable().optional(),
});

async function nextTicketNumber(): Promise<number> {
  const last = await SupportTicketModel.findOne().sort({ number: -1 }).select('number').lean();
  return (last?.number || 1000) + 1;
}

export function ticketRoutes(): Router {
  const router = Router();

  router.get(
    '/',
    route(async (req, res) => {
      const q = pageQuery
        .extend({
          status: z.enum(TICKET_STATUSES).optional(),
          mine: z.enum(['true', 'false']).optional(),
          /** queue = most urgent first (missed and soonest deadlines, then by support tier). */
          sort: z.enum(['queue', 'recent']).default('recent'),
          sla: z.enum(['breached']).optional(),
          tier: z.enum(Object.keys(SUPPORT_TIERS) as [string, ...string[]]).optional(),
        })
        .parse(req.query);
      const filter: Record<string, unknown> = {};
      if (q.status) filter.status = q.status;
      if (q.mine === 'true') filter.assigneeStaffId = req.staff!.id;
      if (q.tier) filter.supportTier = q.tier;
      if (q.sla === 'breached') {
        filter.status = { $in: ['open', 'pending'] };
        filter.nextDueAt = { $lt: new Date() };
      }
      const sort: Record<string, 1 | -1> = q.sort === 'queue' ? { nextDueAt: 1, tierRank: 1, createdAt: 1 } : { updatedAt: -1 };
      const [rows, total] = await Promise.all([
        SupportTicketModel.find(filter).sort(sort).skip((q.page - 1) * q.limit).limit(q.limit).select('-entries').lean(),
        SupportTicketModel.countDocuments(filter),
      ]);
      const orgs = await OrganizationModel.find({ _id: { $in: rows.map((r) => r.organizationId).filter((id): id is string => !!id) } }).select('name').lean();
      const names = new Map(orgs.map((o) => [String(o._id), o.name]));
      const now = new Date();
      res.json({
        success: true,
        data: rows.map((r) => ({ ...r, organizationName: r.organizationId ? names.get(r.organizationId) || null : null, sla: slaState(r, now) })),
        meta: pageMeta(q.page, q.limit, total),
      });
    })
  );

  /** Monthly SLA report per customer (Enterprise by default). ?format=csv downloads it. */
  router.get(
    '/sla-report',
    route(async (req, res) => {
      const q = z
        .object({
          month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).default(() => {
            const d = new Date();
            d.setUTCMonth(d.getUTCMonth() - 1);
            return d.toISOString().slice(0, 7);
          }),
          organizationId: objectId.optional(),
          tier: z.enum(['all', ...Object.keys(SUPPORT_TIERS)] as [string, ...string[]]).default('premium'),
          format: z.enum(['json', 'csv']).default('json'),
        })
        .parse(req.query);
      const report = await buildSlaReport(q.month, { organizationId: q.organizationId, tier: q.organizationId || q.tier === 'all' ? undefined : q.tier });
      if (q.format === 'csv') {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="sla-report-${q.month}.csv"`);
        res.send(slaReportCsv(report));
        return;
      }
      ok(res, report);
    })
  );

  router.get(
    '/:id',
    route(async (req, res) => {
      const ticket = await SupportTicketModel.findById(objectId.parse(req.params.id)).lean();
      if (!ticket) throw notFound('Ticket not found');
      const org = ticket.organizationId ? await OrganizationModel.findById(ticket.organizationId).select('name').lean() : null;
      ok(res, { ...ticket, organizationName: org?.name || null, sla: slaState(ticket) });
    })
  );

  router.post(
    '/',
    requireRole('support'),
    route(async (req, res) => {
      const body = createSchema.parse(req.body);
      if (!body.organizationId && !body.contactEmail) throw badRequest('Link the ticket to a customer or give a contact email');
      if (body.organizationId && !(await OrganizationModel.exists({ _id: body.organizationId }))) throw notFound('Customer not found');
      // Retry once if two tickets race for the same number (unique index).
      for (let attempt = 0; ; attempt++) {
        try {
          const openedAt = new Date();
          const plan = await planForOrganization(body.organizationId);
          const priority = (body.priority || SUPPORT_TIERS[PLAN_SUPPORT_TIER[plan]].defaultPriority) as SupportPriority;
          const sla = slaFields(plan, priority, openedAt);
          const ticket = await SupportTicketModel.create({
            ...body,
            priority,
            ...sla,
            nextDueAt: sla.firstResponseDueAt,
            number: await nextTicketNumber(),
            createdByEmail: req.staff!.email,
            entries: [],
          });
          await recordStaffAction(req, 'ops', { action: 'ticket.create', targetType: 'ticket', targetId: String(ticket._id), organizationId: body.organizationId });
          return ok(res, ticket, 201);
        } catch (err) {
          if (attempt < 2 && (err as { code?: number }).code === 11000) continue;
          throw err;
        }
      }
    })
  );

  router.patch(
    '/:id',
    requireRole('support'),
    route(async (req, res) => {
      const body = updateSchema.parse(req.body);
      const ticket = await SupportTicketModel.findById(objectId.parse(req.params.id));
      if (!ticket) throw notFound('Ticket not found');
      const by = req.staff!.email;
      if (body.status && body.status !== ticket.status) {
        ticket.entries.push({ at: new Date(), staffEmail: by, kind: 'status', body: `${ticket.status} → ${body.status}` });
        ticket.status = body.status;
        ticket.resolvedAt = body.status === 'resolved' ? new Date() : undefined;
      }
      if (body.priority && body.priority !== ticket.priority) {
        ticket.priority = body.priority;
        // Targets follow the new priority, still measured from when the ticket opened.
        if (ticket.planSlug) {
          const sla = slaFields(ticket.planSlug as never, body.priority, ticket.createdAt);
          ticket.firstResponseDueAt = sla.firstResponseDueAt;
          ticket.resolutionDueAt = sla.resolutionDueAt;
          const now = Date.now();
          if (sla.firstResponseDueAt.getTime() > now) ticket.firstResponseBreachedAt = undefined;
          if (sla.resolutionDueAt.getTime() > now) ticket.resolutionBreachedAt = undefined;
          ticket.entries.push({ at: new Date(), staffEmail: by, kind: 'sla', body: `Priority ${body.priority}: first reply due ${utc(sla.firstResponseDueAt)}, resolution due ${utc(sla.resolutionDueAt)}` });
        }
      }
      ticket.set('nextDueAt', nextDueAt(ticket));
      if (body.assigneeStaffId !== undefined) {
        if (body.assigneeStaffId === null) {
          ticket.assigneeStaffId = undefined;
          ticket.assigneeEmail = undefined;
          ticket.entries.push({ at: new Date(), staffEmail: by, kind: 'assign', body: 'Unassigned' });
        } else {
          const assignee = await StaffUserModel.findOne({ _id: body.assigneeStaffId, status: 'active' });
          if (!assignee) throw badRequest('That staff member does not exist or is disabled');
          ticket.assigneeStaffId = assignee._id as never;
          ticket.assigneeEmail = assignee.email;
          ticket.entries.push({ at: new Date(), staffEmail: by, kind: 'assign', body: `Assigned to ${assignee.email}` });
        }
      }
      await ticket.save();
      await recordStaffAction(req, 'ops', { action: 'ticket.update', targetType: 'ticket', targetId: String(ticket._id), organizationId: ticket.organizationId, metadata: body });
      ok(res, ticket);
    })
  );

  router.post(
    '/:id/comments',
    requireRole('support', 'sales', 'finance'),
    route(async (req, res) => {
      const { body, reply } = z.object({ body: z.string().trim().min(1).max(5000), reply: z.boolean().default(false) }).parse(req.body);
      // A reply to the customer stops the first-reply clock; only support staff answer customers.
      if (reply && !hasAnyRole(req.staff!, ['support'])) throw badRequest('Only support staff can log a reply to the customer');
      const ticket = await SupportTicketModel.findById(objectId.parse(req.params.id));
      if (!ticket) throw notFound('Ticket not found');
      const at = new Date();
      ticket.entries.push({ at, staffEmail: req.staff!.email, kind: reply ? 'reply' : 'comment', body });
      if (reply && !ticket.firstRespondedAt) ticket.firstRespondedAt = at;
      ticket.set('nextDueAt', nextDueAt(ticket));
      await ticket.save();
      ok(res, ticket, 201);
    })
  );

  return router;
}
