import { Router, Request, Response } from 'express';
import { BillingProviderFactory } from './billing-provider.factory';
import { SubscriptionModel } from '../../database/models/subscription.model';
import { AuditLogModel } from '../../database/models/audit-log.model';

const router: Router = Router();

/**
 * POST /api/v1/webhooks/razorpay
 * Receives Razorpay subscription and payment webhook events.
 */
router.post('/', async (req: Request, res: Response) => {
  const signature = req.headers['x-razorpay-signature'] as string | undefined;
  const rawBody = (req as any).rawBody || JSON.stringify(req.body);

  const razorpay = BillingProviderFactory.getRazorpayProvider();
  if (razorpay && signature) {
    const isValid = razorpay.verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      return res.status(400).json({ error: 'Invalid Razorpay signature' });
    }
  }

  const event = req.body;
  const eventType = event.event;

  try {
    if (eventType === 'subscription.activated' || eventType === 'subscription.charged') {
      const subEntity = event.payload?.subscription?.entity;
      const notes = subEntity?.notes || {};
      const organizationId = notes.organizationId;
      const planSlug = notes.planSlug || 'pro';

      if (organizationId) {
        await SubscriptionModel.findOneAndUpdate(
          { organizationId },
          {
            $set: {
              planId: `plan_${planSlug}`,
              planName: planSlug === 'business' ? 'Business Plan' : 'Professional Plan',
              status: 'active',
              provider: 'razorpay',
              currency: 'INR',
              gatewaySubscriptionId: subEntity?.id,
              currentPeriodStart: new Date(),
              currentPeriodEnd: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
              cancelAtPeriodEnd: false,
            },
          },
          { new: true, upsert: true }
        );

        await AuditLogModel.create({
          organizationId,
          action: 'billing.subscription.charged',
          resourceType: 'subscription',
          resourceId: subEntity?.id || 'razorpay_sub',
          details: { event: eventType, planSlug },
        });
      }
    } else if (eventType === 'subscription.cancelled') {
      const subEntity = event.payload?.subscription?.entity;
      const notes = subEntity?.notes || {};
      const organizationId = notes.organizationId;

      if (organizationId) {
        await SubscriptionModel.findOneAndUpdate(
          { organizationId },
          { $set: { status: 'canceled', cancelAtPeriodEnd: true } }
        );

        await AuditLogModel.create({
          organizationId,
          action: 'billing.subscription.canceled',
          resourceType: 'subscription',
          resourceId: subEntity?.id || 'razorpay_sub',
          details: { event: eventType },
        });
      }
    }

    return res.status(200).json({ received: true });
  } catch (err: any) {
    return res.status(500).json({ error: 'Webhook processing error', message: err.message });
  }
});

export default router;
