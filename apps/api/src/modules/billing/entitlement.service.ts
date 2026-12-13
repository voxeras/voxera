import { addonDefinition, featuresWithAddons, getBasePlan, planAllowsAddon, PLAN_FEATURES, type PlanFeature, type PlanSlug } from '@voxera/constants';
import { ForbiddenError } from '../../common/errors/forbidden-error';
import { SubscriptionModel } from '@voxera/db/models/subscription.model';
import { OrganizationModel } from '@voxera/db/models/organization.model';
import { OrganizationMembershipModel } from '@voxera/db/models/organization-membership.model';
import { OrganizationInvitationModel } from '@voxera/db/models/organization-invitation.model';
import { WorkspaceModel } from '@voxera/db/models/workspace.model';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { QuotaUsageModel } from '@voxera/db/models/quota-usage.model';

export type { PlanFeature };
export type PlanLimitName = 'workspaces' | 'socialAccounts' | 'members' | 'storage' | 'aiCredits';

const FEATURES: Record<string, PlanFeature[]> = PLAN_FEATURES;

export interface OrganizationEntitlement {
  organizationId: string;
  planSlug: string;
  planName: string;
  status: string;
  features: PlanFeature[];
  /** Active add-on slugs (see ADDON_CATALOG). */
  addons: string[];
  limits: {
    workspaces: number;
    socialAccounts: number;
    members: number;
    aiCredits: number;
    storageMb: number;
  };
}

/**
 * Add-ons that count right now: not canceled, still paid for (Razorpay periods), and allowed on
 * the current plan (a downgrade below an add-on's minimum plan switches it off).
 */
export function activeAddons(
  addons: Array<{ slug: string; status: string; paidThrough?: Date | null }>,
  plan: PlanSlug,
  now = new Date()
): string[] {
  return addons
    .filter((a) => a.status === 'active' && (!a.paidThrough || new Date(a.paidThrough) > now))
    .filter((a) => {
      const def = addonDefinition(a.slug);
      return Boolean(def && planAllowsAddon(plan, def));
    })
    .map((a) => a.slug);
}

function resolvePlan(planId?: string | null) {
  return getBasePlan(planId);
}

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

export class EntitlementService {
  public async getEntitlement(organizationId: string): Promise<OrganizationEntitlement> {
    let sub = await SubscriptionModel.findOne({ organizationId, deletedAt: null });
    if (!sub) {
      sub = await SubscriptionModel.create({
        organizationId,
        planId: 'plan_free',
        planName: 'Starter (Free)',
        status: 'active',
        provider: 'razorpay',
        currency: 'INR',
        countryCode: 'IN',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 1000 * 60 * 60 * 24 * 365),
        priceMonthly: 0,
      });
    }

    const plan = resolvePlan(sub.planId);
    const limits = { ...plan.limits };
    if (plan.slug === 'enterprise') {
      const org = await OrganizationModel.findById(organizationId).lean();
      const overrides = (org as { limitOverrides?: Record<string, number> } | null)?.limitOverrides;
      if (overrides) {
        (['workspaces', 'socialAccounts', 'members', 'aiCredits', 'storageMb'] as const).forEach((key) => {
          const value = overrides[key];
          if (typeof value === 'number' && value > 0) limits[key] = value;
        });
      }
    }
    const addons = activeAddons(sub.addons || [], plan.slug as PlanSlug);
    return {
      organizationId,
      planSlug: plan.slug,
      planName: plan.name,
      status: sub.status,
      features: featuresWithAddons(FEATURES[plan.slug] || [], addons),
      addons,
      limits,
    };
  }

  public assertWritable(entitlement: OrganizationEntitlement): void {
    if (entitlement.status === 'past_due' || entitlement.status === 'canceled') {
      throw new ForbiddenError(
        'This subscription is not active. Update billing to continue.',
        { limit: 'subscription', status: entitlement.status },
        'plan_limit'
      );
    }
  }

  public async assertFeature(organizationId: string, feature: PlanFeature): Promise<OrganizationEntitlement> {
    const entitlement = await this.getEntitlement(organizationId);
    if (!entitlement.features.includes(feature)) {
      throw new ForbiddenError(
        'This feature is not included in your plan. Upgrade to use it.',
        { feature },
        'plan_feature'
      );
    }
    return entitlement;
  }

  public async assertRoom(
    organizationId: string,
    limitName: 'workspaces' | 'socialAccounts' | 'members',
    additional = 1
  ): Promise<void> {
    const entitlement = await this.getEntitlement(organizationId);
    this.assertWritable(entitlement);
    if (additional <= 0) return;

    const used = await this.countUsed(organizationId, limitName);
    const limit = entitlement.limits[limitName];
    if (used + additional > limit) {
      throw new ForbiddenError(
        `Your plan includes ${limit} ${limitName}. Upgrade to add more.`,
        { limit: limitName, used, max: limit },
        'plan_limit'
      );
    }
  }

  public async assertStorage(organizationId: string, additionalBytes: number): Promise<void> {
    const entitlement = await this.getEntitlement(organizationId);
    this.assertWritable(entitlement);
    const quota = await this.ensureQuota(organizationId, entitlement);
    const limitBytes = entitlement.limits.storageMb * 1024 * 1024;
    if ((quota.storageUsedBytes || 0) + additionalBytes > limitBytes) {
      throw new ForbiddenError(
        'Storage quota for your plan is full. Upgrade to upload more.',
        { limit: 'storage', max: limitBytes },
        'plan_limit'
      );
    }
  }

  public async addStorage(organizationId: string, bytes: number): Promise<void> {
    if (!bytes) return;
    const entitlement = await this.getEntitlement(organizationId);
    await this.ensureQuota(organizationId, entitlement);
    await QuotaUsageModel.updateOne(
      { organizationId, periodMonth: currentMonth() },
      { $inc: { storageUsedBytes: bytes } }
    );
  }

  public async releaseStorage(organizationId: string, bytes: number): Promise<void> {
    if (!bytes) return;
    const quota = await QuotaUsageModel.findOne({ organizationId, periodMonth: currentMonth() });
    if (!quota) return;
    quota.storageUsedBytes = Math.max(0, (quota.storageUsedBytes || 0) - bytes);
    await quota.save();
  }

  public async reserveAiCredits(organizationId: string, credits: number): Promise<void> {
    const entitlement = await this.getEntitlement(organizationId);
    this.assertWritable(entitlement);
    const quota = await this.ensureQuota(organizationId, entitlement);
    const limit = entitlement.limits.aiCredits;
    const used = quota.aiCreditsUsed || 0;
    if (used + credits > limit) {
      throw new ForbiddenError(
        `Monthly AI credits for your plan are used (${used}/${limit}). Upgrade to continue.`,
        { limit: 'aiCredits', used, max: limit },
        'plan_limit'
      );
    }
    await QuotaUsageModel.updateOne(
      { organizationId, periodMonth: currentMonth() },
      { $inc: { aiCreditsUsed: credits } }
    );
  }

  public async releaseAiCredits(organizationId: string, credits: number): Promise<void> {
    if (!credits) return;
    const quota = await QuotaUsageModel.findOne({ organizationId, periodMonth: currentMonth() });
    if (!quota) return;
    quota.aiCreditsUsed = Math.max(0, (quota.aiCreditsUsed || 0) - credits);
    await quota.save();
  }

  private async countUsed(organizationId: string, limitName: 'workspaces' | 'socialAccounts' | 'members') {
    if (limitName === 'workspaces') {
      return WorkspaceModel.countDocuments({ organizationId, deletedAt: null });
    }
    if (limitName === 'socialAccounts') {
      return SocialProviderAccountModel.countDocuments({ organizationId, deletedAt: null });
    }
    const members = await OrganizationMembershipModel.countDocuments({
      organizationId,
      deletedAt: null,
    });
    const pendingInvites = await OrganizationInvitationModel.countDocuments({
      organizationId,
      status: 'pending',
      expiresAt: { $gt: new Date() },
    });
    return members + pendingInvites;
  }

  private async ensureQuota(organizationId: string, entitlement: OrganizationEntitlement) {
    const storageLimitBytes = entitlement.limits.storageMb * 1024 * 1024;
    return QuotaUsageModel.findOneAndUpdate(
      { organizationId, periodMonth: currentMonth() },
      {
        $set: {
          aiCreditsLimit: entitlement.limits.aiCredits,
          storageLimitBytes,
        },
        $setOnInsert: {
          aiCreditsUsed: 0,
          storageUsedBytes: 0,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
  }
}

export async function syncOrganizationBillingFields(
  organizationId: string,
  planSlug: string,
  status: 'active' | 'trialing' | 'past_due' | 'canceled'
) {
  await OrganizationModel.updateOne(
    { _id: organizationId },
    { $set: { planId: planSlug, subscriptionStatus: status } }
  );
}

export const entitlementService = new EntitlementService();
