import { Router } from 'express';
import { z } from 'zod';
import { OrganizationModel } from '@voxera/db/models/organization.model';
import { OrganizationMembershipModel } from '@voxera/db/models/organization-membership.model';
import { SubscriptionModel } from '@voxera/db/models/subscription.model';
import { UserModel } from '@voxera/db/models/user.model';
import { CustomerNoteModel } from '@voxera/db/models/customer-note.model';
import { SupportTicketModel } from '@voxera/db/models/support-ticket.model';
import { LeadModel } from '@voxera/db/models/lead.model';
import { badRequest, forbidden, notFound, ok, recordStaffAction, requireRole, route } from '@voxera/staff-auth';
import { escapeRegex, objectId, pageMeta, pageQuery } from '../../lib';

const LIMIT_KEYS = ['workspaces', 'socialAccounts', 'members', 'aiCredits', 'storageMb'] as const;

const listQuery = pageQuery.extend({
  q: z.string().max(100).optional(),
  plan: z.string().max(40).optional(),
  status: z.enum(['trialing', 'active', 'past_due', 'canceled']).optional(),
});

async function ownerEmails(ownerIds: string[]) {
  const users = await UserModel.find({ _id: { $in: ownerIds.filter((id) => /^[0-9a-f]{24}$/i.test(id)) } })
    .select('email firstName lastName')
    .lean();
  return new Map(users.map((u) => [String(u._id), u as unknown as { email: string; firstName?: string; lastName?: string }]));
}

/** Customers are Voxera organizations. Read-only except for staff notes and enterprise limits. */
export function customerRoutes(): Router {
  const router = Router();

  router.get(
    '/',
    route(async (req, res) => {
      const q = listQuery.parse(req.query);
      const filter: Record<string, unknown> = { deletedAt: null };
      if (q.plan) filter.planId = new RegExp(`^${escapeRegex(q.plan)}`, 'i');
      if (q.status) filter.subscriptionStatus = q.status;
      if (q.q) {
        const rx = new RegExp(escapeRegex(q.q), 'i');
        const users = await UserModel.find({ email: rx }).select('_id').limit(50).lean();
        filter.$or = [{ name: rx }, { slug: rx }, { billingEmail: rx }, { ownerId: { $in: users.map((u) => String(u._id)) } }];
      }
      const [rows, total] = await Promise.all([
        OrganizationModel.find(filter)
          .read('secondaryPreferred')
          .sort({ createdAt: -1 })
          .skip((q.page - 1) * q.limit)
          .limit(q.limit)
          .select('name slug planId subscriptionStatus billingEmail ownerId usageCounters createdAt')
          .lean(),
        OrganizationModel.countDocuments(filter).read('secondaryPreferred'),
      ]);
      const owners = await ownerEmails(rows.map((r) => r.ownerId));
      res.json({
        success: true,
        data: rows.map((r) => ({
          id: String(r._id),
          name: r.name,
          slug: r.slug,
          plan: r.planId,
          status: r.subscriptionStatus,
          ownerEmail: owners.get(r.ownerId)?.email || r.billingEmail || null,
          members: r.usageCounters?.members ?? 0,
          socialAccounts: r.usageCounters?.socialAccounts ?? 0,
          createdAt: r.createdAt,
        })),
        meta: pageMeta(q.page, q.limit, total),
      });
    })
  );

  router.get(
    '/:id',
    route(async (req, res) => {
      const id = objectId.parse(req.params.id);
      const org = await OrganizationModel.findOne({ _id: id, deletedAt: null }).lean();
      if (!org) throw notFound('Customer not found');
      const [owners, memberships, subscriptions, notes, tickets, lead] = await Promise.all([
        ownerEmails([org.ownerId]),
        OrganizationMembershipModel.find({ organizationId: id }).sort({ createdAt: 1 }).limit(50).lean(),
        SubscriptionModel.find({ organizationId: id }).sort({ createdAt: -1 }).limit(10).lean(),
        CustomerNoteModel.find({ organizationId: id }).sort({ pinned: -1, createdAt: -1 }).limit(100).lean(),
        SupportTicketModel.find({ organizationId: id }).sort({ updatedAt: -1 }).limit(20).select('number subject status priority assigneeEmail updatedAt').lean(),
        LeadModel.findOne({ organizationId: id }).select('name stage ownerEmail').lean(),
      ]);
      const members = await ownerEmails(memberships.map((m) => m.userId));
      const owner = owners.get(org.ownerId);
      ok(res, {
        id: String(org._id),
        name: org.name,
        slug: org.slug,
        website: org.website,
        industry: org.industry,
        billingEmail: org.billingEmail,
        plan: org.planId,
        status: org.subscriptionStatus,
        trialEndsAt: org.trialEndsAt,
        usage: org.usageCounters,
        limitOverrides: org.limitOverrides || null,
        createdAt: org.createdAt,
        owner: owner ? { email: owner.email, name: [owner.firstName, owner.lastName].filter(Boolean).join(' ') } : null,
        members: memberships.map((m) => ({ userId: m.userId, email: members.get(m.userId)?.email || null, role: m.orgRole, status: m.status })),
        subscriptions: subscriptions.map((s) => ({
          id: String(s._id),
          planName: s.planName,
          provider: s.provider,
          status: s.status,
          currency: s.currency,
          priceMonthly: s.priceMonthly,
          currentPeriodEnd: s.currentPeriodEnd,
          cancelAtPeriodEnd: s.cancelAtPeriodEnd,
        })),
        notes,
        tickets,
        lead,
      });
    })
  );

  router.post(
    '/:id/notes',
    requireRole('support', 'sales', 'finance'),
    route(async (req, res) => {
      const id = objectId.parse(req.params.id);
      const { body, pinned } = z.object({ body: z.string().trim().min(1).max(5000), pinned: z.boolean().default(false) }).parse(req.body);
      if (!(await OrganizationModel.exists({ _id: id }))) throw notFound('Customer not found');
      const note = await CustomerNoteModel.create({ organizationId: id, body, pinned, authorStaffId: req.staff!.id, authorEmail: req.staff!.email });
      await recordStaffAction(req, 'ops', { action: 'customer.note.create', targetType: 'organization', targetId: id, organizationId: id });
      ok(res, note, 201);
    })
  );

  router.patch(
    '/:id/notes/:noteId',
    route(async (req, res) => {
      const { pinned } = z.object({ pinned: z.boolean() }).parse(req.body);
      const note = await CustomerNoteModel.findOneAndUpdate({ _id: objectId.parse(req.params.noteId), organizationId: req.params.id }, { pinned }, { returnDocument: 'after' });
      if (!note) throw notFound('Note not found');
      ok(res, note);
    })
  );

  router.delete(
    '/:id/notes/:noteId',
    route(async (req, res) => {
      const note = await CustomerNoteModel.findOne({ _id: objectId.parse(req.params.noteId), organizationId: req.params.id });
      if (!note) throw notFound('Note not found');
      if (String(note.authorStaffId) !== req.staff!.id && !req.staff!.roles.includes('superadmin')) throw forbidden('Only the author or a superadmin can delete a note');
      await note.deleteOne();
      await recordStaffAction(req, 'ops', { action: 'customer.note.delete', targetType: 'note', targetId: String(note._id), organizationId: req.params.id });
      ok(res, { deleted: true });
    })
  );

  router.put(
    '/:id/limits',
    requireRole('finance'),
    route(async (req, res) => {
      const id = objectId.parse(req.params.id);
      const limits = z
        .object(Object.fromEntries(LIMIT_KEYS.map((k) => [k, z.number().int().positive().max(10_000_000).nullable().optional()])))
        .parse(req.body);
      const org = await OrganizationModel.findById(id);
      if (!org) throw notFound('Customer not found');
      if (!String(org.planId).toLowerCase().startsWith('enterprise')) throw badRequest('Custom limits only apply to Enterprise customers');
      const clean = Object.fromEntries(Object.entries(limits).filter(([, v]) => typeof v === 'number'));
      const before = org.limitOverrides;
      org.limitOverrides = Object.keys(clean).length ? clean : null;
      org.markModified('limitOverrides');
      await org.save();
      await recordStaffAction(req, 'ops', { action: 'customer.limits.update', targetType: 'organization', targetId: id, organizationId: id, metadata: { before, after: org.limitOverrides } });
      ok(res, { limitOverrides: org.limitOverrides });
    })
  );

  return router;
}
