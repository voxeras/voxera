import { Router } from 'express';
import { z } from 'zod';
import { SupportTicketModel, TICKET_PRIORITIES, TICKET_STATUSES } from '@voxera/db/models/support-ticket.model';
import { StaffUserModel } from '@voxera/db/models/staff-user.model';
import { OrganizationModel } from '@voxera/db/models/organization.model';
import { badRequest, notFound, ok, recordStaffAction, requireRole, route } from '@voxera/staff-auth';
import { objectId, pageMeta, pageQuery } from '../../lib';

const createSchema = z.object({
  subject: z.string().trim().min(1).max(200),
  description: z.string().max(10000).optional(),
  organizationId: objectId.optional(),
  contactEmail: z.string().email().optional(),
  priority: z.enum(TICKET_PRIORITIES).default('normal'),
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
      const q = pageQuery.extend({ status: z.enum(TICKET_STATUSES).optional(), mine: z.enum(['true', 'false']).optional() }).parse(req.query);
      const filter: Record<string, unknown> = {};
      if (q.status) filter.status = q.status;
      if (q.mine === 'true') filter.assigneeStaffId = req.staff!.id;
      const [rows, total] = await Promise.all([
        SupportTicketModel.find(filter).sort({ updatedAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit).select('-entries').lean(),
        SupportTicketModel.countDocuments(filter),
      ]);
      const orgs = await OrganizationModel.find({ _id: { $in: rows.map((r) => r.organizationId).filter(Boolean) } }).select('name').lean();
      const names = new Map(orgs.map((o) => [String(o._id), o.name]));
      res.json({ success: true, data: rows.map((r) => ({ ...r, organizationName: r.organizationId ? names.get(r.organizationId) || null : null })), meta: pageMeta(q.page, q.limit, total) });
    })
  );

  router.get(
    '/:id',
    route(async (req, res) => {
      const ticket = await SupportTicketModel.findById(objectId.parse(req.params.id)).lean();
      if (!ticket) throw notFound('Ticket not found');
      const org = ticket.organizationId ? await OrganizationModel.findById(ticket.organizationId).select('name').lean() : null;
      ok(res, { ...ticket, organizationName: org?.name || null });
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
          const ticket = await SupportTicketModel.create({ ...body, number: await nextTicketNumber(), createdByEmail: req.staff!.email, entries: [] });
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
      if (body.priority) ticket.priority = body.priority;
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
      const { body } = z.object({ body: z.string().trim().min(1).max(5000) }).parse(req.body);
      const ticket = await SupportTicketModel.findByIdAndUpdate(
        objectId.parse(req.params.id),
        { $push: { entries: { at: new Date(), staffEmail: req.staff!.email, kind: 'comment', body } } },
        { new: true }
      );
      if (!ticket) throw notFound('Ticket not found');
      ok(res, ticket, 201);
    })
  );

  return router;
}
