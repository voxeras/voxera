import { Router } from 'express';
import { z } from 'zod';
import { LeadModel, LEAD_STAGES } from '@voxera/db/models/lead.model';
import { StaffUserModel } from '@voxera/db/models/staff-user.model';
import { OrganizationModel } from '@voxera/db/models/organization.model';
import { badRequest, notFound, ok, recordStaffAction, requireRole, route } from '@voxera/staff-auth';
import { escapeRegex, objectId, pageMeta, pageQuery } from '../../lib';

const leadFields = {
  name: z.string().trim().min(1).max(120),
  email: z.string().email(),
  company: z.string().trim().max(160).optional(),
  countryCode: z.string().length(2).optional(),
  source: z.string().max(60).optional(),
  stage: z.enum(LEAD_STAGES).optional(),
  planInterest: z.string().max(40).optional(),
  valueMonthly: z.number().min(0).max(10_000_000).optional(),
  currency: z.string().length(3).optional(),
  nextStep: z.string().max(300).optional(),
  nextStepAt: z.coerce.date().optional(),
  notes: z.string().max(5000).optional(),
  lostReason: z.string().max(300).optional(),
  ownerStaffId: objectId.nullable().optional(),
  organizationId: objectId.nullable().optional(),
};

export function leadRoutes(): Router {
  const router = Router();
  // The pipeline is sales data: support and finance don't see it.
  router.use(requireRole('sales'));

  router.get(
    '/',
    route(async (req, res) => {
      const q = pageQuery.extend({ stage: z.enum(LEAD_STAGES).optional(), q: z.string().max(100).optional(), mine: z.enum(['true', 'false']).optional() }).parse(req.query);
      const filter: Record<string, unknown> = {};
      if (q.stage) filter.stage = q.stage;
      if (q.mine === 'true') filter.ownerStaffId = req.staff!.id;
      if (q.q) {
        const rx = new RegExp(escapeRegex(q.q), 'i');
        filter.$or = [{ name: rx }, { email: rx }, { company: rx }];
      }
      const [rows, total, byStage] = await Promise.all([
        LeadModel.find(filter).sort({ updatedAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit).lean(),
        LeadModel.countDocuments(filter),
        LeadModel.aggregate<{ _id: string; count: number; value: number }>([{ $group: { _id: '$stage', count: { $sum: 1 }, value: { $sum: { $ifNull: ['$valueMonthly', 0] } } } }]),
      ]);
      res.json({ success: true, data: rows, meta: { ...pageMeta(q.page, q.limit, total), byStage } });
    })
  );

  async function resolveLinks(body: { ownerStaffId?: string | null; organizationId?: string | null }) {
    const update: Record<string, unknown> = {};
    if (body.ownerStaffId === null) Object.assign(update, { ownerStaffId: null, ownerEmail: null });
    else if (body.ownerStaffId) {
      const owner = await StaffUserModel.findOne({ _id: body.ownerStaffId, status: 'active' });
      if (!owner) throw badRequest('That staff member does not exist or is disabled');
      Object.assign(update, { ownerStaffId: owner._id, ownerEmail: owner.email });
    }
    if (body.organizationId === null) update.organizationId = null;
    else if (body.organizationId) {
      if (!(await OrganizationModel.exists({ _id: body.organizationId }))) throw badRequest('That customer does not exist');
      update.organizationId = body.organizationId;
    }
    return update;
  }

  router.post(
    '/',
    requireRole('sales'),
    route(async (req, res) => {
      const body = z.object(leadFields).parse(req.body);
      const { ownerStaffId, organizationId, ...fields } = body;
      const links = await resolveLinks({ ownerStaffId: ownerStaffId === undefined ? req.staff!.id : ownerStaffId, organizationId });
      const lead = await LeadModel.create({ ...fields, ...links });
      await recordStaffAction(req, 'ops', { action: 'lead.create', targetType: 'lead', targetId: String(lead._id) });
      ok(res, lead, 201);
    })
  );

  router.patch(
    '/:id',
    requireRole('sales'),
    route(async (req, res) => {
      const body = z.object(leadFields).partial().parse(req.body);
      const links = await resolveLinks(body);
      const { ownerStaffId: _o, organizationId: _g, ...rest } = body;
      const lead = await LeadModel.findByIdAndUpdate(objectId.parse(req.params.id), { ...rest, ...links }, { returnDocument: 'after', runValidators: true });
      if (!lead) throw notFound('Lead not found');
      await recordStaffAction(req, 'ops', { action: 'lead.update', targetType: 'lead', targetId: String(lead._id), metadata: { stage: body.stage } });
      ok(res, lead);
    })
  );

  router.delete(
    '/:id',
    requireRole('sales'),
    route(async (req, res) => {
      const lead = await LeadModel.findByIdAndDelete(objectId.parse(req.params.id));
      if (!lead) throw notFound('Lead not found');
      await recordStaffAction(req, 'ops', { action: 'lead.delete', targetType: 'lead', targetId: String(lead._id), metadata: { email: lead.email } });
      ok(res, { deleted: true });
    })
  );

  return router;
}
