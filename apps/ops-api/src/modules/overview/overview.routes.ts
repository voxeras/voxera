import { Router } from 'express';
import { OrganizationModel } from '@voxera/db/models/organization.model';
import { SupportTicketModel } from '@voxera/db/models/support-ticket.model';
import { LeadModel } from '@voxera/db/models/lead.model';
import { StaffUserModel } from '@voxera/db/models/staff-user.model';
import { ok, route } from '@voxera/staff-auth';

type Bucket = { _id: string | null; count: number };

/** Headline numbers for the ops home screen. Reads from a replica when one exists. */
export function overviewRoutes(): Router {
  const router = Router();
  router.get(
    '/',
    route(async (req, res) => {
      const since = new Date(Date.now() - 30 * 86_400_000);
      const live = { deletedAt: null };
      const [byPlan, byStatus, newCustomers, ticketStatus, myTickets, leadStages, staff] = await Promise.all([
        OrganizationModel.aggregate<Bucket>([{ $match: live }, { $group: { _id: '$planId', count: { $sum: 1 } } }]).read('secondaryPreferred'),
        OrganizationModel.aggregate<Bucket>([{ $match: live }, { $group: { _id: '$subscriptionStatus', count: { $sum: 1 } } }]).read('secondaryPreferred'),
        OrganizationModel.countDocuments({ ...live, createdAt: { $gte: since } }).read('secondaryPreferred'),
        SupportTicketModel.aggregate<Bucket>([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        SupportTicketModel.countDocuments({ assigneeStaffId: req.staff!.id, status: { $ne: 'resolved' } }),
        LeadModel.aggregate<Bucket & { value: number }>([{ $group: { _id: '$stage', count: { $sum: 1 }, value: { $sum: { $ifNull: ['$valueMonthly', 0] } } } }]),
        StaffUserModel.find({ status: 'active' }).select('name email roles').sort({ name: 1 }).lean(),
      ]);
      const toMap = (rows: Bucket[]) => Object.fromEntries(rows.map((r) => [r._id ?? 'unknown', r.count]));
      ok(res, {
        customers: { total: byPlan.reduce((n, r) => n + r.count, 0), newLast30Days: newCustomers, byPlan: toMap(byPlan), byStatus: toMap(byStatus) },
        tickets: { byStatus: toMap(ticketStatus), assignedToMe: myTickets },
        leads: { byStage: Object.fromEntries(leadStages.map((r) => [r._id, { count: r.count, valueMonthly: r.value }])) },
        // Used by the ops console to fill "assign to" pickers.
        staff: staff.map((s) => ({ id: String(s._id), name: s.name, email: s.email, roles: s.roles })),
      });
    })
  );
  return router;
}
