import {
  ADDON_CATALOG,
  addonDefinition,
  addonPrice,
  normalizePlanSlug,
  planAllowsAddon,
  PLAN_FEATURE_LABELS,
  PLAN_FEATURES,
  type AddonDefinition,
} from '@voxera/constants';
import { SubscriptionModel, type SubscriptionAddon } from '@voxera/db/models/subscription.model';
import { AuditLogModel } from '@voxera/db/models/audit-log.model';
import { auditEntry } from '../audit/audit-entry';
import { BadRequestError, NotFoundError } from '../../common/errors';
import { forgetPlan } from '../../common/middleware/org-rate-limit';
import { logger } from '../../common/utils/logger';
import { BillingProviderFactory } from './billing-provider.factory';
import { activeAddons } from './entitlement.service';

const DAY_MS = 86_400_000;
/** Razorpay plans are paid 30 days at a time; an add-on bought mid-period pays for the days left. */
const RAZORPAY_PERIOD_DAYS = 30;

type Actor = { id: string; name?: string; email?: string };

function stripeProductId(slug: string) {
  return `voxera_addon_${slug}`;
}

/** Amount for the rest of a Razorpay period, rounded to the currency's units (at least one day). */
export function proratedAmount(monthly: number, periodEnd: Date, currency: string, now = new Date()) {
  const days = Math.max(1, Math.ceil((periodEnd.getTime() - now.getTime()) / DAY_MS));
  const raw = (monthly * Math.min(days, RAZORPAY_PERIOD_DAYS)) / RAZORPAY_PERIOD_DAYS;
  return currency.toUpperCase() === 'INR' ? Math.max(1, Math.round(raw)) : Math.max(0.5, Math.round(raw * 100) / 100);
}

async function audit(organizationId: string, actor: Actor, action: string, details: Record<string, unknown>) {
  await AuditLogModel.create(auditEntry({
    organizationId,
    actor: { id: actor.id, name: actor.name || 'User', email: actor.email || '' },
    action,
    resourceType: 'subscription',
    resourceId: organizationId,
    details,
  })).catch((err: Error) => logger.warn({ err: err.message }, 'add-on audit log failed'));
}

export class AddonService {
  /** The catalog priced for this organization, with what it already has. */
  async list(organizationId: string) {
    const sub = await SubscriptionModel.findOne({ organizationId, deletedAt: null }).lean();
    const plan = normalizePlanSlug(sub?.planId) || 'free';
    const active = new Set(activeAddons(sub?.addons || [], plan));
    const country = sub?.countryCode || 'US';
    const currency = sub?.currency || 'USD';
    const paidPlan = plan !== 'free' && (sub?.status === 'active' || sub?.status === 'trialing');
    return {
      plan,
      provider: sub?.provider || null,
      addons: ADDON_CATALOG.map((def) => {
        const own = sub?.addons?.find((a) => a.slug === def.slug);
        const price = addonPrice(def, country, currency);
        return {
          slug: def.slug,
          name: def.name,
          description: def.description,
          // Only what the current plan doesn't already include.
          unlocks: def.features.filter((f) => !PLAN_FEATURES[plan].includes(f)).map((f) => PLAN_FEATURE_LABELS[f]),
          price,
          minimumPlan: def.minimumPlan,
          available: paidPlan && planAllowsAddon(plan, def),
          active: active.has(def.slug),
          cancelAtPeriodEnd: Boolean(own?.status === 'active' && own.cancelAtPeriodEnd),
          paidThrough: own?.paidThrough || null,
        };
      }),
    };
  }

  private async loadForPurchase(organizationId: string, slug: string) {
    const def = addonDefinition(slug);
    if (!def) throw new NotFoundError('Unknown add-on');
    const sub = await SubscriptionModel.findOne({ organizationId, deletedAt: null });
    const plan = normalizePlanSlug(sub?.planId) || 'free';
    if (!sub || plan === 'free') throw new BadRequestError('Add-ons need a paid plan. Choose a plan first.');
    if (sub.status !== 'active' && sub.status !== 'trialing') throw new BadRequestError('Update your payment details before adding anything to your plan.');
    if (!planAllowsAddon(plan, def)) throw new BadRequestError(`${def.name} is available from the ${def.minimumPlan} plan.`);
    if (activeAddons(sub.addons || [], plan).includes(slug) && !sub.addons.find((a) => a.slug === slug)?.cancelAtPeriodEnd) {
      throw new BadRequestError(`${def.name} is already part of your plan.`);
    }
    return { def, sub };
  }

  private async saveAddon(organizationId: string, entry: SubscriptionAddon) {
    await SubscriptionModel.updateOne({ organizationId }, { $pull: { addons: { slug: entry.slug } } });
    await SubscriptionModel.updateOne({ organizationId }, { $push: { addons: entry } });
    forgetPlan(organizationId);
  }

  /**
   * Buys an add-on. Stripe: added to the plan's subscription and the prorated amount is charged
   * now. Razorpay: returns an order for the rest of the period; `confirmRazorpay` activates it.
   */
  async buy(organizationId: string, slug: string, actor: Actor) {
    const { def, sub } = await this.loadForPurchase(organizationId, slug);
    // Changed their mind before a paid Razorpay period ran out: keep it, no new charge.
    const own = sub.addons?.find((a) => a.slug === slug && a.status === 'active' && a.cancelAtPeriodEnd);
    if (own && own.paidThrough && new Date(own.paidThrough) > new Date()) {
      await SubscriptionModel.updateOne({ organizationId, 'addons.slug': slug }, { $set: { 'addons.$.cancelAtPeriodEnd': false, 'addons.$.canceledAt': null } });
      forgetPlan(organizationId);
      return { status: 'active' as const, gateway: own.provider };
    }
    const price = addonPrice(def, sub.countryCode || 'US', sub.currency || 'USD');

    if (sub.provider === 'stripe') {
      const stripe = BillingProviderFactory.getStripeProvider();
      if (!stripe) throw new BadRequestError('Stripe isn’t configured on this server.');
      if (!sub.subscriptionId) throw new BadRequestError('We couldn’t find your Stripe subscription. Contact support.');
      const live = await stripe.getSubscription(sub.subscriptionId);
      const interval = live.items[0]?.interval === 'year' ? 'year' : 'month';
      const currency = live.currency || price.currency.toLowerCase();
      const amount = interval === 'year' ? price.yearly : price.monthly;
      await stripe.ensureProduct(stripeProductId(def.slug), `Voxera ${def.name}`);
      let item: { id: string };
      try {
        item = await stripe.addSubscriptionItem({
          subscriptionId: sub.subscriptionId,
          productId: stripeProductId(def.slug),
          amount,
          currency,
          interval,
          metadata: { organizationId, addon: def.slug },
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message.replace(/^STRIPE_ERROR:\s*/, '') : 'Payment failed';
        throw new BadRequestError(`The payment didn’t go through: ${msg}`);
      }
      await this.saveAddon(organizationId, {
        slug: def.slug,
        status: 'active',
        provider: 'stripe',
        stripeItemId: item.id,
        priceMonthly: price.monthly,
        currency: currency.toUpperCase(),
        startedAt: new Date(),
        paidThrough: null,
        cancelAtPeriodEnd: false,
      });
      await audit(organizationId, actor, 'billing.addon.added', { addon: def.slug, provider: 'stripe', amount, interval });
      return { status: 'active' as const, gateway: 'stripe' as const };
    }

    if (sub.provider === 'razorpay') {
      const razorpay = BillingProviderFactory.getRazorpayProvider();
      if (!razorpay) throw new BadRequestError('Razorpay isn’t configured on this server.');
      const periodEnd = sub.currentPeriodEnd && sub.currentPeriodEnd > new Date() ? sub.currentPeriodEnd : null;
      if (!periodEnd) throw new BadRequestError('Your plan period has ended. Renew the plan first, then add this.');
      const amount = proratedAmount(price.monthly, periodEnd, price.currency);
      const order = await razorpay.createOrder({
        amount,
        currency: price.currency,
        receipt: `addon_${def.slug}_${Date.now()}`,
        notes: { organizationId, kind: 'addon', addon: def.slug, paidThrough: periodEnd.toISOString(), priceMonthly: String(price.monthly) },
      });
      return {
        status: 'pending_payment' as const,
        gateway: 'razorpay' as const,
        razorpayOrderId: order.id,
        keyId: razorpay.publicKeyId,
        amount: order.amount,
        currency: order.currency,
        name: def.name,
      };
    }

    throw new BadRequestError('Add-ons can’t be bought with this payment method yet. Contact support.');
  }

  /** Razorpay checkout finished: check the signature and the order, then switch the add-on on. */
  async confirmRazorpay(
    organizationId: string,
    payment: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string },
    actor: Actor
  ) {
    const razorpay = BillingProviderFactory.getRazorpayProvider();
    if (!razorpay) throw new BadRequestError('Razorpay isn’t configured on this server.');
    if (!razorpay.verifyPaymentSignature(payment)) throw new BadRequestError('Invalid Razorpay payment signature');
    const order = await razorpay.fetchOrder(payment.razorpay_order_id);
    if (order.notes?.organizationId !== organizationId) throw new BadRequestError('This payment does not belong to this organization');
    if (order.notes?.kind !== 'addon' || !addonDefinition(order.notes.addon)) throw new BadRequestError('This order is not for an add-on');
    if (order.status !== 'paid' && !(order.amount_paid > 0)) throw new BadRequestError('This order has not been paid');
    const sub = await SubscriptionModel.findOne({ organizationId, deletedAt: null }).lean();
    const existing = sub?.addons?.find((a) => a.slug === order.notes.addon);
    if (existing?.razorpayOrderId === order.id && existing.status === 'active') return { status: 'active' as const };
    await this.saveAddon(organizationId, {
      slug: order.notes.addon,
      status: 'active',
      provider: 'razorpay',
      razorpayOrderId: order.id,
      priceMonthly: Number(order.notes.priceMonthly) || 0,
      currency: order.currency,
      startedAt: new Date(),
      paidThrough: new Date(order.notes.paidThrough),
      cancelAtPeriodEnd: false,
    });
    await audit(organizationId, actor, 'billing.addon.added', { addon: order.notes.addon, provider: 'razorpay', paymentId: payment.razorpay_payment_id });
    return { status: 'active' as const };
  }

  /** Stripe: removed now, unused time credited. Razorpay: stays on until the paid period ends. */
  async cancel(organizationId: string, slug: string, actor: Actor) {
    const sub = await SubscriptionModel.findOne({ organizationId, deletedAt: null });
    const entry = sub?.addons?.find((a) => a.slug === slug && a.status === 'active');
    if (!sub || !entry) throw new NotFoundError('This add-on isn’t part of your plan.');
    if (entry.provider === 'stripe' && entry.stripeItemId) {
      const stripe = BillingProviderFactory.getStripeProvider();
      if (!stripe) throw new BadRequestError('Stripe isn’t configured on this server.');
      await stripe.deleteSubscriptionItem(entry.stripeItemId).catch((err: Error & { status?: number }) => {
        if (err.status !== 404) throw new BadRequestError(err.message.replace(/^STRIPE_ERROR:\s*/, ''));
      });
      await SubscriptionModel.updateOne(
        { organizationId, 'addons.slug': slug },
        { $set: { 'addons.$.status': 'canceled', 'addons.$.canceledAt': new Date(), 'addons.$.stripeItemId': null } }
      );
    } else {
      await SubscriptionModel.updateOne({ organizationId, 'addons.slug': slug }, { $set: { 'addons.$.cancelAtPeriodEnd': true, 'addons.$.canceledAt': new Date() } });
    }
    forgetPlan(organizationId);
    await audit(organizationId, actor, 'billing.addon.canceled', { addon: slug, provider: entry.provider });
    return { canceled: true, until: entry.provider === 'stripe' ? null : entry.paidThrough || null };
  }

  /**
   * Stripe webhook: make our add-ons match the subscription's items (removed in the Stripe
   * dashboard or the customer portal, or the whole subscription ended).
   */
  async syncFromStripe(
    organizationId: string,
    items: Array<{ id: string; metadata?: Record<string, string> }>,
    subscriptionEnded: boolean,
    eventCreatedAt: Date = new Date()
  ) {
    const sub = await SubscriptionModel.findOne({ organizationId, deletedAt: null });
    if (!sub?.addons?.length) return { changed: 0 };
    const liveIds = new Set(items.map((i) => i.id));
    let changed = 0;
    for (const a of sub.addons) {
      if (a.provider !== 'stripe' || a.status !== 'active') continue;
      // Events can arrive out of order: one from before this add-on was bought says nothing about it.
      if (new Date(a.startedAt) > eventCreatedAt) continue;
      if (subscriptionEnded || !a.stripeItemId || !liveIds.has(a.stripeItemId)) {
        a.status = 'canceled';
        a.canceledAt = new Date();
        changed += 1;
      }
    }
    if (changed) {
      sub.markModified('addons');
      await sub.save();
      forgetPlan(organizationId);
    }
    return { changed };
  }
}

export const addonService = new AddonService();
export type { AddonDefinition };
