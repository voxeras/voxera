import { Router } from 'express';
import { z } from 'zod';
import { StaffUserModel } from '@voxera/db/models/staff-user.model';
import { StaffSessionModel } from '@voxera/db/models/staff-session.model';
import { StaffAuditLogModel } from '@voxera/db/models/staff-audit-log.model';
import { accessReviewCsv, buildAccessReview } from './access-review';
import { STAFF_ROLES, badRequest, hashStaffPassword, notFound, ok, publicStaff, recordStaffAction, requireRole, route } from '@voxera/staff-auth';

const createSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(120),
  password: z.string().min(12).max(200),
  roles: z.array(z.enum(STAFF_ROLES)).min(1),
});

const staffId = z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid staff id');

const updateSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  roles: z.array(z.enum(STAFF_ROLES)).min(1).optional(),
  status: z.enum(['active', 'disabled']).optional(),
});

/** Staff directory. Superadmin only; mounted inside the admin console. */
export function staffRoutes(): Router {
  const router = Router();
  router.use(requireRole('superadmin'));

  router.get('/', route(async (_req, res) => ok(res, (await StaffUserModel.find().sort({ createdAt: 1 })).map((u) => ({ ...publicStaff(u), status: u.status, lastLoginAt: u.lastLoginAt })))));

  router.post(
    '/',
    route(async (req, res) => {
      const body = createSchema.parse(req.body);
      if (await StaffUserModel.exists({ email: body.email.toLowerCase() })) throw badRequest('A staff member with this email already exists');
      const user = await StaffUserModel.create({ email: body.email, name: body.name, roles: body.roles, passwordHash: await hashStaffPassword(body.password) });
      await recordStaffAction(req, 'admin', { action: 'staff.create', targetType: 'staff', targetId: String(user._id), metadata: { roles: body.roles } });
      ok(res, publicStaff(user), 201);
    })
  );

  router.patch(
    '/:id',
    route(async (req, res) => {
      const id = staffId.parse(req.params.id);
      const body = updateSchema.parse(req.body);
      if (id === req.staff!.id && (body.status === 'disabled' || (body.roles && !body.roles.includes('superadmin')))) {
        throw badRequest('You cannot disable yourself or remove your own superadmin role');
      }
      const user = await StaffUserModel.findByIdAndUpdate(id, body, { returnDocument: 'after' });
      if (!user) throw notFound('Staff member not found');
      if (body.status === 'disabled' || body.roles) {
        await StaffSessionModel.updateMany({ staffUserId: user._id, revokedAt: null }, { revokedAt: new Date() });
      }
      await recordStaffAction(req, 'admin', { action: 'staff.update', targetType: 'staff', targetId: String(user._id), metadata: body });
      ok(res, publicStaff(user));
    })
  );

  router.post(
    '/:id/reset-2fa',
    route(async (req, res) => {
      const user = await StaffUserModel.findByIdAndUpdate(staffId.parse(req.params.id), { totpEnabled: false, $unset: { totpSecretEncrypted: 1, totpLastStep: 1 } }, { returnDocument: 'after' });
      if (!user) throw notFound('Staff member not found');
      await StaffSessionModel.updateMany({ staffUserId: user._id, revokedAt: null }, { revokedAt: new Date() });
      await recordStaffAction(req, 'admin', { action: 'staff.reset_2fa', targetType: 'staff', targetId: String(user._id) });
      ok(res, publicStaff(user));
    })
  );

  // Quarterly access review for SOC 2. JSON for the page, CSV for the evidence folder.
  router.get(
    '/access-review',
    route(async (req, res) => {
      const review = await buildAccessReview();
      await recordStaffAction(req, 'admin', { action: 'staff.access_review_export', targetType: 'staff', targetId: 'all', metadata: review.summary });
      if (req.query.format === 'csv') {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="staff-access-review-${review.generatedAt.slice(0, 10)}.csv"`);
        res.send(accessReviewCsv(review.rows));
        return;
      }
      ok(res, review);
    })
  );

  router.get(
    '/audit',
    route(async (req, res) => {
      const { limit } = z.object({ limit: z.coerce.number().int().min(1).max(500).default(100) }).parse(req.query);
      ok(res, await StaffAuditLogModel.find().sort({ createdAt: -1 }).limit(limit).lean());
    })
  );

  return router;
}
