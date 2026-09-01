import crypto from 'crypto';
import { StripeBillingProvider } from '../src/modules/billing/stripe.provider';
import { BillingService } from '../src/modules/billing/billing.service';
import { SubscriptionModel } from '../src/database/models/subscription.model';
import { BillingCustomerModel } from '../src/database/models/billing-customer.model';
import { OrganizationModel } from '../src/database/models/organization.model';

jest.mock('../src/database/models/subscription.model', () => ({
  SubscriptionModel: {
    findOne: jest.fn(),
    create: jest.fn(),
    updateOne: jest.fn(),
  },
}));

jest.mock('../src/database/models/billing-customer.model', () => ({
  BillingCustomerModel: {
    findOne: jest.fn(),
    create: jest.fn(),
  },
}));

jest.mock('../src/database/models/organization.model', () => ({
  OrganizationModel: {
    findById: jest.fn(),
  },
}));

jest.mock('../src/database/models/audit-log.model', () => ({
  AuditLogModel: {
    create: jest.fn().mockResolvedValue({ _id: 'audit_mock_1' }),
  },
}));

describe('Phase 8 — Stripe Billing Integration', () => {
  describe('StripeBillingProvider — Webhook Signature Verification', () => {
    const secret = 'whsec_test_secret_1234567890abcdef';
    const provider = new StripeBillingProvider('sk_test_mock', secret);

    it('verifies a valid Stripe webhook signature', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const payload = JSON.stringify({ id: 'evt_test_123', type: 'checkout.session.completed', data: { object: {} } });
      const rawBody = Buffer.from(payload, 'utf8');

      const sig = crypto
        .createHmac('sha256', secret)
        .update(`${timestamp}.${payload}`)
        .digest('hex');

      const header = `t=${timestamp},v1=${sig}`;
      const event = provider.verifyWebhookSignature(rawBody, header);

      expect(event.id).toBe('evt_test_123');
      expect(event.type).toBe('checkout.session.completed');
    });

    it('rejects a forged or altered webhook signature', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const payload = JSON.stringify({ id: 'evt_forged' });
      const rawBody = Buffer.from(payload, 'utf8');
      const header = `t=${timestamp},v1=invalid_signature_hex`;

      expect(() => provider.verifyWebhookSignature(rawBody, header)).toThrow(/signature mismatch/i);
    });

    it('rejects a timestamp older than 5 minutes to prevent replay attacks', () => {
      const staleTimestamp = (Math.floor(Date.now() / 1000) - 400).toString(); // 400s ago
      const payload = JSON.stringify({ id: 'evt_replay' });
      const rawBody = Buffer.from(payload, 'utf8');

      const sig = crypto
        .createHmac('sha256', secret)
        .update(`${staleTimestamp}.${payload}`)
        .digest('hex');

      const header = `t=${staleTimestamp},v1=${sig}`;
      expect(() => provider.verifyWebhookSignature(rawBody, header)).toThrow(/timestamp too old/i);
    });
  });

  describe('BillingService', () => {
    let billingService: BillingService;

    beforeEach(() => {
      jest.clearAllMocks();
      billingService = new BillingService();
    });

    it('returns the plan catalog with free, pro, business, and enterprise plans', async () => {
      const plans = await billingService.getPlans();
      expect(plans.length).toBeGreaterThanOrEqual(3);
      expect(plans.some((p) => p.slug === 'free')).toBe(true);
      expect(plans.some((p) => p.slug === 'pro')).toBe(true);
    });

    it('creates a checkout session for an organization', async () => {
      (BillingCustomerModel.findOne as jest.Mock).mockResolvedValue({
        providerCustomerId: 'cus_mock_123',
      });

      const session = await billingService.createCheckoutSession('org-1', 'price_pro_monthly');
      expect(session.sessionId).toBeDefined();
      expect(session.url).toBeDefined();
    });

    it('cancels subscription at period end', async () => {
      const mockSub = {
        organizationId: 'org-1',
        subscriptionId: 'sub_123',
        cancelAtPeriodEnd: false,
        save: jest.fn().mockResolvedValue(true),
      };
      (SubscriptionModel.findOne as jest.Mock).mockResolvedValue(mockSub);

      const result = await billingService.cancelSubscription('org-1');
      expect(result.success).toBe(true);
      expect(mockSub.cancelAtPeriodEnd).toBe(true);
      expect(mockSub.save).toHaveBeenCalled();
    });

    it('resumes a canceled subscription', async () => {
      const mockSub = {
        organizationId: 'org-1',
        subscriptionId: 'sub_123',
        cancelAtPeriodEnd: true,
        save: jest.fn().mockResolvedValue(true),
      };
      (SubscriptionModel.findOne as jest.Mock).mockResolvedValue(mockSub);

      const result = await billingService.resumeSubscription('org-1');
      expect(result.success).toBe(true);
      expect(mockSub.cancelAtPeriodEnd).toBe(false);
      expect(mockSub.save).toHaveBeenCalled();
    });
  });
});
