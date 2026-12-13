import { Router } from 'express';
import { z } from 'zod';
import { BASE_PLANS_USD, PLAN_FEATURES, PLAN_FEATURE_LABELS, getPppPricingForCountry } from '@voxera/constants';
import { FeatureFlagModel } from '@voxera/db/models/feature-flag.model';
import { badRequest, notFound, ok, recordStaffAction, requireRole, route } from '@voxera/staff-auth';
import { objectId } from '../../lib';

const flagSchema = z.object({
  key: z.string().trim().regex(/^[a-z0-9][a-z0-9._-]{1,63}$/, 'Use lowercase letters, numbers, dots, dashes or underscores'),
  name: z.string().trim().min(1).max(120),
  description: z.string().max(500).optional(),
  enabled: z.boolean().default(false),
  scope: z.enum(['global', 'organization', 'workspace', 'user']).default('global'),
  scopeId: z.string().max(64).optional(),
  rolloutPercentage: z.number().int().min(0).max(100).default(100),
});

export function configRoutes(): Router {
  const router = Router();

  /** The plan catalogue as customers see it, with local pricing for key markets. Read-only: prices live in code. */
  router.get(
    '/plans',
    route(async (req, res) => {
      const { country } = z.object({ country: z.string().length(2).default('IN') }).parse(req.query);
      const local = getPppPricingForCountry(country);
      ok(res, {
        plans: BASE_PLANS_USD.map((p) => ({
          ...p,
          gatedFeatures: (PLAN_FEATURES[p.slug as keyof typeof PLAN_FEATURES] || []).map((f) => ({ key: f, label: PLAN_FEATURE_LABELS[f] })),
          local: local.plans.find((lp) => lp.slug === p.slug) || null,
        })),
        market: { country: local.country, currency: local.currency, symbol: local.currencySymbol, discountPercentage: local.discountPercentage, gateway: local.recommendedGateway },
      });
    })
  );

  router.get('/flags', route(async (_req, res) => ok(res, await FeatureFlagModel.find().sort({ key: 1 }).lean())));

  router.post(
    '/flags',
    requireRole('superadmin'),
    route(async (req, res) => {
      const body = flagSchema.parse(req.body);
      if (body.scope !== 'global' && !body.scopeId) throw badRequest('Give the id of the organization, workspace or user this flag targets');
      if (await FeatureFlagModel.exists({ key: body.key, scope: body.scope, scopeId: body.scopeId ?? null })) throw badRequest('A flag with this key and scope already exists');
      const flag = await FeatureFlagModel.create(body);
      await recordStaffAction(req, 'ops', { action: 'flag.create', targetType: 'feature_flag', targetId: body.key, metadata: body });
      ok(res, flag, 201);
    })
  );

  router.patch(
    '/flags/:id',
    requireRole('superadmin'),
    route(async (req, res) => {
      const body = flagSchema.partial().omit({ key: true }).parse(req.body);
      const before = await FeatureFlagModel.findById(objectId.parse(req.params.id)).lean();
      if (!before) throw notFound('Flag not found');
      const flag = await FeatureFlagModel.findByIdAndUpdate(before._id, body, { returnDocument: 'after', runValidators: true });
      await recordStaffAction(req, 'ops', { action: 'flag.update', targetType: 'feature_flag', targetId: before.key, metadata: { before: { enabled: before.enabled, rolloutPercentage: before.rolloutPercentage }, after: body } });
      ok(res, flag);
    })
  );

  router.delete(
    '/flags/:id',
    requireRole('superadmin'),
    route(async (req, res) => {
      const flag = await FeatureFlagModel.findByIdAndDelete(objectId.parse(req.params.id));
      if (!flag) throw notFound('Flag not found');
      await recordStaffAction(req, 'ops', { action: 'flag.delete', targetType: 'feature_flag', targetId: flag.key });
      ok(res, { deleted: true });
    })
  );

  return router;
}
