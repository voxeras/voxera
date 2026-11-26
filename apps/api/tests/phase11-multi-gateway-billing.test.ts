import crypto from 'crypto';
import { getPppPricingForCountry, SUPPORTED_CURRENCIES } from '@voxera/constants';
import { BillingProviderFactory } from '../src/modules/billing/billing-provider.factory';
import { RazorpayBillingProvider } from '../src/modules/billing/razorpay.provider';
import { StripeBillingProvider } from '../src/modules/billing/stripe.provider';
import { BillingService } from '../src/modules/billing/billing.service';

jest.mock('../src/database/models/subscription.model', () => ({
  SubscriptionModel: {
    findOne: jest.fn().mockResolvedValue({
      organizationId: 'org_test_123',
      planId: 'plan_pro',
      status: 'active',
      save: jest.fn().mockResolvedValue(true),
    }),
    create: jest.fn().mockResolvedValue({
      organizationId: 'org_test_123',
      planId: 'plan_pro',
      status: 'active',
    }),
    findOneAndUpdate: jest.fn().mockResolvedValue({
      _id: 'sub_123',
      organizationId: 'org_test_123',
      planId: 'plan_pro',
      status: 'active',
    }),
  },
}));

jest.mock('../src/database/models/billing-customer.model', () => ({
  BillingCustomerModel: {
    findOne: jest.fn().mockResolvedValue({
      organizationId: 'org_test_123',
      providerCustomerId: 'cus_rzp_mock_123',
    }),
    create: jest.fn().mockResolvedValue({
      organizationId: 'org_test_123',
      providerCustomerId: 'cus_rzp_mock_123',
    }),
  },
}));

jest.mock('../src/database/models/organization.model', () => ({
  OrganizationModel: {
    findById: jest.fn().mockResolvedValue({
      _id: 'org_test_123',
      name: 'Acme India Pvt Ltd',
      billingEmail: 'billing@acme.in',
    }),
    findOne: jest.fn().mockResolvedValue({
      _id: 'org_test_123',
      name: 'Acme India Pvt Ltd',
      billingEmail: 'billing@acme.in',
    }),
  },
}));

jest.mock('../src/database/models/audit-log.model', () => ({
  AuditLogModel: {
    create: jest.fn().mockResolvedValue({ _id: 'audit_mock_1' }),
  },
}));

describe('Phase 11: Multi-Gateway Billing & Country-Specific PPP Pricing', () => {
  let billingService: BillingService;

  beforeEach(() => {
    jest.clearAllMocks();
    billingService = new BillingService();
  });

  it('should calculate localized Purchasing Power Parity (PPP) prices for India (INR)', () => {
    const inCatalog = getPppPricingForCountry('IN');

    expect(inCatalog.country).toBe('IN');
    expect(inCatalog.currency).toBe('INR');
    expect(inCatalog.currencySymbol).toBe('₹');
    expect(inCatalog.recommendedGateway).toBe('razorpay');
    expect(inCatalog.discountPercentage).toBeGreaterThan(0);

    const proPlan = inCatalog.plans.find((p) => p.slug === 'pro');
    expect(proPlan).toBeDefined();
    expect(proPlan?.priceMonthly).toBe(3999);
    expect(proPlan?.formattedMonthly).toBe('₹3,999');
  });

  it('should calculate standard Tier 1 prices for United States (USD)', () => {
    const usCatalog = getPppPricingForCountry('US');

    expect(usCatalog.country).toBe('US');
    expect(usCatalog.currency).toBe('USD');
    expect(usCatalog.currencySymbol).toBe('$');
    expect(usCatalog.recommendedGateway).toBe('stripe');
    expect(usCatalog.discountPercentage).toBe(0);

    const proPlan = usCatalog.plans.find((p) => p.slug === 'pro');
    expect(proPlan).toBeDefined();
    expect(proPlan?.priceMonthly).toBe(79);
    expect(proPlan?.formattedMonthly).toBe('$79');
  });

  it('should calculate localized European prices with EUR currency exchange', () => {
    const deCatalog = getPppPricingForCountry('DE');

    expect(deCatalog.country).toBe('DE');
    expect(deCatalog.currency).toBe('EUR');
    expect(deCatalog.currencySymbol).toBe('€');
    expect(deCatalog.recommendedGateway).toBe('stripe');

    const proPlan = deCatalog.plans.find((p) => p.slug === 'pro');
    expect(proPlan).toBeDefined();
    expect(proPlan?.priceMonthly).toBeCloseTo(79 * 0.92, 1);
  });

  it('should correctly resolve Razorpay for Indian checkouts and Stripe for Global checkouts', () => {
    // When India or INR requested
    const rzpResolution = BillingProviderFactory.resolveProvider({
      countryCode: 'IN',
      currency: 'INR',
      gateway: 'auto',
    });
    expect(rzpResolution.resolvedGateway).toBe('razorpay');

    // When US or USD requested
    const stripeResolution = BillingProviderFactory.resolveProvider({
      countryCode: 'US',
      currency: 'USD',
      gateway: 'auto',
    });
    expect(stripeResolution.resolvedGateway).toBe('stripe');

    // When explicit gateway requested
    const explicitRzp = BillingProviderFactory.resolveProvider({
      countryCode: 'US',
      gateway: 'razorpay',
    });
    expect(explicitRzp.resolvedGateway).toBe('razorpay');
  });

  it('should verify Razorpay HMAC-SHA256 payment signatures', () => {
    const provider = new RazorpayBillingProvider('rzp_test_key', 'test_secret_123');
    const orderId = 'order_DA9812903';
    const paymentId = 'pay_99812903';

    const signature = crypto
      .createHmac('sha256', 'test_secret_123')
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const isValid = provider.verifyPaymentSignature({
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    });

    expect(isValid).toBe(true);

    const isInvalid = provider.verifyPaymentSignature({
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: 'tampered_signature_123',
    });

    expect(isInvalid).toBe(false);
  });

  describe('checkout and payment verification (real provider, mocked network)', () => {
    const provider = new RazorpayBillingProvider('rzp_test_key', 'test_secret_123');
    const fetchMock = jest.fn();
    const sign = (orderId: string, paymentId: string) =>
      crypto.createHmac('sha256', 'test_secret_123').update(`${orderId}|${paymentId}`).digest('hex');
    const jsonResponse = (body: unknown) => ({ ok: true, json: async () => body });

    beforeEach(() => {
      fetchMock.mockReset();
      (global as any).fetch = fetchMock;
      jest.spyOn(BillingProviderFactory, 'resolveProvider').mockReturnValue({ provider, resolvedGateway: 'razorpay' });
      jest.spyOn(BillingProviderFactory, 'getRazorpayProvider').mockReturnValue(provider);
    });

    afterEach(() => jest.restoreAllMocks());

    it('charges the catalog price of the selected plan', async () => {
      fetchMock.mockResolvedValue(jsonResponse({ id: 'order_1', amount: 399900, currency: 'INR' }));
      const session = await billingService.createCheckoutSession('org_test_123', {
        planSlug: 'pro',
        gateway: 'razorpay',
        countryCode: 'IN',
        currency: 'INR',
        billingInterval: 'monthly',
      });

      expect(session.gateway).toBe('razorpay');
      expect(session.sessionId).toBe('order_1');
      const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(sent.amount).toBe(399900); // 3,999 INR in paise
      expect(sent.notes).toMatchObject({ organizationId: 'org_test_123', planSlug: 'pro' });
    });

    it('normalizes legacy plan slugs instead of silently charging a different plan', async () => {
      fetchMock.mockResolvedValue(jsonResponse({ id: 'order_2', amount: 399900, currency: 'INR' }));
      await billingService.createCheckoutSession('org_test_123', { planSlug: 'professional', countryCode: 'IN', currency: 'INR' });
      expect(JSON.parse(fetchMock.mock.calls[0][1].body).notes.planSlug).toBe('pro');
    });

    it('rejects unknown plans and the free plan', async () => {
      await expect(
        billingService.createCheckoutSession('org_test_123', { planSlug: 'platinum', countryCode: 'IN', currency: 'INR' })
      ).rejects.toThrow(/Unknown plan/);
      await expect(
        billingService.createCheckoutSession('org_test_123', { planSlug: 'free', countryCode: 'IN', currency: 'INR' })
      ).rejects.toThrow(/free plan/);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('activates the plan recorded on the paid order, ignoring the plan the client sends', async () => {
      const syncSpy = jest
        .spyOn(billingService, 'syncOrganizationPlan')
        .mockResolvedValue({ save: jest.fn() } as any);
      fetchMock.mockResolvedValue(
        jsonResponse({
          id: 'order_3',
          amount: 399900,
          amount_paid: 399900,
          currency: 'INR',
          status: 'paid',
          notes: { organizationId: 'org_test_123', planSlug: 'pro' },
        })
      );

      await billingService.verifyRazorpayPayment('org_test_123', {
        razorpay_order_id: 'order_3',
        razorpay_payment_id: 'pay_3',
        razorpay_signature: sign('order_3', 'pay_3'),
        planSlug: 'enterprise', // tampered by the client
      });

      expect(syncSpy).toHaveBeenCalledWith('org_test_123', 'pro', 'INR', 'IN', 'razorpay');
    });

    it('rejects a valid payment that belongs to another organization', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({ id: 'order_4', amount: 399900, amount_paid: 399900, currency: 'INR', status: 'paid', notes: { organizationId: 'someone_else', planSlug: 'pro' } })
      );
      await expect(
        billingService.verifyRazorpayPayment('org_test_123', {
          razorpay_order_id: 'order_4',
          razorpay_payment_id: 'pay_4',
          razorpay_signature: sign('order_4', 'pay_4'),
        })
      ).rejects.toThrow(/does not belong/);
    });

    it('rejects an order that has not been paid', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({ id: 'order_5', amount: 399900, amount_paid: 0, currency: 'INR', status: 'created', notes: { organizationId: 'org_test_123', planSlug: 'pro' } })
      );
      await expect(
        billingService.verifyRazorpayPayment('org_test_123', {
          razorpay_order_id: 'order_5',
          razorpay_payment_id: 'pay_5',
          razorpay_signature: sign('order_5', 'pay_5'),
        })
      ).rejects.toThrow(/not been paid/);
    });
  });
});
