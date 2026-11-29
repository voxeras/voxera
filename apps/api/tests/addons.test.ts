import { addonDefinition, addonPrice, allowanceFor, featuresWithAddons } from '@voxera/constants';
import { SubscriptionModel } from '@voxera/db/models/subscription.model';
import { AuditLogModel } from '@voxera/db/models/audit-log.model';
import { BillingProviderFactory } from '../src/modules/billing/billing-provider.factory';
import { activeAddons, entitlementService } from '../src/modules/billing/entitlement.service';
import { AddonService, proratedAmount } from '../src/modules/billing/addon.service';
import { ReviewService } from '../src/modules/reviews/review.service';

const DAY = 86_400_000;
const lean = <T>(v: T) => ({ lean: async () => v });
const actor = { id: 'u1', name: 'Asha', email: 'asha@example.com' };

describe('add-on catalog', () => {
  it('adds add-on allowance on top of the plan, and leaves uncapped allowances uncapped', () => {
    expect(allowanceFor('modash', 'search', 'pro')).toEqual({ key: 'searches', limit: 0 });
    expect(allowanceFor('modash', 'search', 'pro', ['creator_discovery'])).toEqual({ key: 'searches', limit: 300 });
    expect(allowanceFor('modash', 'report', 'business', ['creator_discovery'])).toEqual({ key: 'reports', limit: 120 });
    expect(allowanceFor('yelp', 'call', 'business')).toEqual({ key: 'calls', limit: 0 });
    expect(allowanceFor('yelp', 'call', 'business', ['yelp_reviews'])).toEqual({ key: 'calls', limit: 1500 });
    expect(allowanceFor('x', 'read', 'pro', ['listening_plus'])).toEqual({ key: 'reads', limit: 12000 });
    expect(allowanceFor('data_partner', 'call', 'enterprise', ['listening_plus'])).toEqual({ key: 'calls', limit: null });
  });

  it('switches features on and prices by country like the plans', () => {
    expect(featuresWithAddons(['listening', 'inbox'], ['creator_discovery'])).toEqual(['listening', 'inbox', 'influencers']);
    const discovery = addonDefinition('creator_discovery')!;
    expect(addonPrice(discovery, 'US')).toMatchObject({ currency: 'USD', monthly: 149, yearly: 1490 });
    expect(addonPrice(discovery, 'IN')).toMatchObject({ currency: 'INR', monthly: 5999, yearly: 59990 });
    expect(addonPrice(discovery, 'BR')).toMatchObject({ currency: 'BRL', monthly: 442.53 });
  });

  it('counts only add-ons that are on, paid for and allowed on the current plan', () => {
    const now = new Date('2026-11-29T00:00:00Z');
    const addons = [
      { slug: 'creator_discovery', status: 'active', paidThrough: null },
      { slug: 'listening_plus', status: 'active', paidThrough: new Date('2026-11-28T00:00:00Z') },
      { slug: 'yelp_reviews', status: 'active', paidThrough: null },
      { slug: 'listening_plus', status: 'canceled', paidThrough: null },
    ];
    expect(activeAddons(addons, 'pro', now)).toEqual(['creator_discovery']);
    expect(activeAddons(addons, 'business', now)).toEqual(['creator_discovery', 'yelp_reviews']);
    expect(activeAddons(addons, 'free', now)).toEqual([]);
  });

  it('prorates a Razorpay add-on to the days left in the plan period', () => {
    const now = new Date('2026-11-01T00:00:00Z');
    expect(proratedAmount(3999, new Date(now.getTime() + 15 * DAY), 'INR', now)).toBe(2000);
    expect(proratedAmount(99, new Date(now.getTime() + 45 * DAY), 'USD', now)).toBe(99);
    expect(proratedAmount(99, new Date(now.getTime() + 3_600_000), 'USD', now)).toBe(3.3);
  });
});

describe('buying and removing add-ons', () => {
  const stripe = {
    getSubscription: jest.fn(),
    ensureProduct: jest.fn().mockResolvedValue('voxera_addon_creator_discovery'),
    addSubscriptionItem: jest.fn(),
    deleteSubscriptionItem: jest.fn().mockResolvedValue(undefined),
  };
  const razorpay = {
    createOrder: jest.fn(),
    fetchOrder: jest.fn(),
    verifyPaymentSignature: jest.fn(),
    publicKeyId: 'rzp_test_key',
  };
  const sub = (over: Record<string, unknown> = {}) => ({
    organizationId: 'org1',
    planId: 'plan_pro',
    status: 'active',
    provider: 'stripe',
    subscriptionId: 'sub_1',
    currency: 'USD',
    countryCode: 'US',
    currentPeriodEnd: new Date(Date.now() + 15 * DAY),
    addons: [],
    ...over,
  });

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    jest.spyOn(BillingProviderFactory, 'getStripeProvider').mockReturnValue(stripe as never);
    jest.spyOn(BillingProviderFactory, 'getRazorpayProvider').mockReturnValue(razorpay as never);
    jest.spyOn(SubscriptionModel, 'updateOne').mockResolvedValue({} as never);
    jest.spyOn(AuditLogModel, 'create').mockResolvedValue({} as never);
  });

  it('Stripe: adds a prorated line item at the subscription’s interval and switches the add-on on', async () => {
    jest.spyOn(SubscriptionModel, 'findOne').mockResolvedValue(sub() as never);
    stripe.getSubscription.mockResolvedValue({ id: 'sub_1', currency: 'usd', items: [{ id: 'si_plan', interval: 'year', metadata: {} }] });
    stripe.addSubscriptionItem.mockResolvedValue({ id: 'si_addon' });
    const out = await new AddonService().buy('org1', 'creator_discovery', actor);
    expect(out).toEqual({ status: 'active', gateway: 'stripe' });
    expect(stripe.addSubscriptionItem).toHaveBeenCalledWith(
      expect.objectContaining({ subscriptionId: 'sub_1', amount: 1490, currency: 'usd', interval: 'year', metadata: { organizationId: 'org1', addon: 'creator_discovery' } })
    );
    const push = (SubscriptionModel.updateOne as jest.Mock).mock.calls.find((c) => c[1].$push)[1].$push.addons;
    expect(push).toMatchObject({ slug: 'creator_discovery', status: 'active', provider: 'stripe', stripeItemId: 'si_addon', priceMonthly: 149 });
  });

  it('Stripe: a declined card adds nothing', async () => {
    jest.spyOn(SubscriptionModel, 'findOne').mockResolvedValue(sub() as never);
    stripe.getSubscription.mockResolvedValue({ id: 'sub_1', currency: 'usd', items: [{ id: 'si_plan', interval: 'month', metadata: {} }] });
    stripe.addSubscriptionItem.mockRejectedValue(new Error('STRIPE_ERROR: Your card was declined.'));
    await expect(new AddonService().buy('org1', 'creator_discovery', actor)).rejects.toThrow('The payment didn’t go through: Your card was declined.');
    expect(SubscriptionModel.updateOne).not.toHaveBeenCalled();
  });

  it('refuses add-ons on the free plan, below their minimum plan, or twice', async () => {
    const find = jest.spyOn(SubscriptionModel, 'findOne');
    find.mockResolvedValueOnce(sub({ planId: 'plan_free' }) as never);
    await expect(new AddonService().buy('org1', 'creator_discovery', actor)).rejects.toThrow(/paid plan/);
    find.mockResolvedValueOnce(sub() as never);
    await expect(new AddonService().buy('org1', 'yelp_reviews', actor)).rejects.toThrow(/from the business plan/);
    find.mockResolvedValueOnce(sub({ addons: [{ slug: 'creator_discovery', status: 'active', cancelAtPeriodEnd: false }] }) as never);
    await expect(new AddonService().buy('org1', 'creator_discovery', actor)).rejects.toThrow(/already part of your plan/);
  });

  it('Razorpay: charges the rest of the period, then activates only a paid order for this organization', async () => {
    const periodEnd = new Date(Date.now() + 15 * DAY);
    jest.spyOn(SubscriptionModel, 'findOne').mockReturnValue(
      Object.assign(Promise.resolve(sub({ provider: 'razorpay', currency: 'INR', countryCode: 'IN', currentPeriodEnd: periodEnd })), lean(sub({ provider: 'razorpay' }))) as never
    );
    razorpay.createOrder.mockResolvedValue({ id: 'order_1', amount: 200000, currency: 'INR' });
    const out = await new AddonService().buy('org1', 'creator_discovery', actor);
    expect(out).toMatchObject({ status: 'pending_payment', razorpayOrderId: 'order_1', keyId: 'rzp_test_key' });
    expect(razorpay.createOrder.mock.calls[0][0]).toMatchObject({ amount: 3000, currency: 'INR', notes: { organizationId: 'org1', kind: 'addon', addon: 'creator_discovery' } });

    const payment = { razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: 'sig' };
    razorpay.verifyPaymentSignature.mockReturnValue(true);
    razorpay.fetchOrder.mockResolvedValue({ id: 'order_1', status: 'paid', amount_paid: 200000, currency: 'INR', notes: { organizationId: 'other', kind: 'addon', addon: 'creator_discovery', paidThrough: periodEnd.toISOString() } });
    await expect(new AddonService().confirmRazorpay('org1', payment, actor)).rejects.toThrow(/does not belong/);
    razorpay.fetchOrder.mockResolvedValue({ id: 'order_1', status: 'paid', amount_paid: 200000, currency: 'INR', notes: { organizationId: 'org1', planSlug: 'pro' } });
    await expect(new AddonService().confirmRazorpay('org1', payment, actor)).rejects.toThrow(/not for an add-on/);
    razorpay.fetchOrder.mockResolvedValue({ id: 'order_1', status: 'paid', amount_paid: 200000, currency: 'INR', notes: { organizationId: 'org1', kind: 'addon', addon: 'creator_discovery', paidThrough: periodEnd.toISOString(), priceMonthly: '3999' } });
    expect(await new AddonService().confirmRazorpay('org1', payment, actor)).toEqual({ status: 'active' });
    const push = (SubscriptionModel.updateOne as jest.Mock).mock.calls.find((c) => c[1].$push)[1].$push.addons;
    expect(push).toMatchObject({ slug: 'creator_discovery', provider: 'razorpay', razorpayOrderId: 'order_1', priceMonthly: 3999, paidThrough: periodEnd });
  });

  it('Stripe removal deletes the item now; Razorpay removal waits for the paid period to end', async () => {
    const find = jest.spyOn(SubscriptionModel, 'findOne');
    find.mockResolvedValueOnce(sub({ addons: [{ slug: 'creator_discovery', status: 'active', provider: 'stripe', stripeItemId: 'si_addon' }] }) as never);
    expect(await new AddonService().cancel('org1', 'creator_discovery', actor)).toEqual({ canceled: true, until: null });
    expect(stripe.deleteSubscriptionItem).toHaveBeenCalledWith('si_addon');
    const paidThrough = new Date(Date.now() + 5 * DAY);
    find.mockResolvedValueOnce(sub({ provider: 'razorpay', addons: [{ slug: 'creator_discovery', status: 'active', provider: 'razorpay', paidThrough }] }) as never);
    expect(await new AddonService().cancel('org1', 'creator_discovery', actor)).toEqual({ canceled: true, until: paidThrough });
    expect((SubscriptionModel.updateOne as jest.Mock).mock.calls.at(-1)[1]).toEqual({ $set: { 'addons.$.cancelAtPeriodEnd': true, 'addons.$.canceledAt': expect.any(Date) } });
  });

  it('Stripe webhook: cancels add-ons whose item is gone, but ignores events from before the purchase', async () => {
    const startedAt = new Date('2026-11-29T10:00:00Z');
    const doc = {
      addons: [{ slug: 'creator_discovery', status: 'active', provider: 'stripe', stripeItemId: 'si_addon', startedAt }],
      markModified: jest.fn(),
      save: jest.fn().mockResolvedValue(undefined),
    };
    jest.spyOn(SubscriptionModel, 'findOne').mockResolvedValue(doc as never);
    const svc = new AddonService();
    expect(await svc.syncFromStripe('org1', [{ id: 'si_plan' }], false, new Date('2026-11-29T09:59:00Z'))).toEqual({ changed: 0 });
    expect(await svc.syncFromStripe('org1', [{ id: 'si_plan' }, { id: 'si_addon' }], false, new Date('2026-11-29T11:00:00Z'))).toEqual({ changed: 0 });
    expect(await svc.syncFromStripe('org1', [{ id: 'si_plan' }], false, new Date('2026-11-29T11:00:00Z'))).toEqual({ changed: 1 });
    expect(doc.addons[0].status).toBe('canceled');
    expect(doc.save).toHaveBeenCalled();
  });
});

describe('Yelp is an add-on', () => {
  afterEach(() => jest.restoreAllMocks());

  it('refuses to add a Yelp page without the Yelp reviews add-on', async () => {
    jest.spyOn(entitlementService, 'getEntitlement').mockResolvedValue({ addons: [] } as never);
    process.env.YELP_API_KEY = 'yk';
    global.fetch = jest.fn() as never;
    await expect(new ReviewService().addYelpSource('org1', 'ws1', 'u1', 'https://www.yelp.com/biz/cafe')).rejects.toThrow(/Yelp reviews is an add-on/);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
