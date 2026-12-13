import { normalizePlanSlug } from '@voxera/constants';
import { Router, Request, Response } from 'express';
import { BillingProviderFactory } from './billing-provider.factory';
import { SubscriptionModel } from '@voxera/db/models/subscription.model';
import { AuditLogModel } from '@voxera/db/models/audit-log.model';
import { auditEntry } from '../audit/audit-entry';
import { billingService } from './billing.service';
import { syncOrganizationBillingFields } from './entitlement.service';

const router: Router = Router();

/**
 * POST /api/v1/webhooks/razorpay
 * Receives Razorpay subscription and payment webhook events.
 */
router.post('/', async (req: Request, res: Response) => {
  const signature = req.headers['x-razorpay-signature'] as string | undefined;
  const rawBody = (req as any).rawBody || JSON.stringify(req.body);

  const razorpay = BillingProviderFactory.getRazorpayProvider();
  if (!razorpay) {
    return res.status(400).json({ error: 'Razorpay is not configured' });
  }
  if (!signature) {
    return res.status(400).json({ error: 'Missing Razorpay signature' });
  }
  const isValid = razorpay.verifyWebhookSignature(rawBody, signature);
  if (!isValid) {
    return res.status(400).json({ error: 'Invalid Razorpay signature' });
  }

  const event = req.body;
  const eventType = event.event;

  try {
    if (eventType === 'subscription.activated' || eventType === 'subscription.charged') {
      const subEntity = event.payload?.subscription?.entity;
      const notes = subEntity?.notes || {};
      const organizationId = notes.organizationId;
      const planSlug = normalizePlanSlug(notes.planSlug);

      // Only activate a plan the order itself names; never guess one.
      if (organizationId && planSlug && planSlug !== 'free') {
        const sub = await billingService.syncOrganizationPlan(organizationId, planSlug, 'INR', 'IN', 'razorpay');
        if (sub && subEntity?.id) {
          sub.gatewaySubscriptionId = subEntity.id;
          await sub.save();
        }

        await AuditLogModel.create(auditEntry({
          organizationId,
          action: 'billing.subscription.charged',
          resourceType: 'subscription',
          resourceId: subEntity?.id || 'razorpay_sub',
          details: { event: eventType, planSlug },
        }));
      }
    } else if (eventType === 'subscription.cancelled') {
      const subEntity = event.payload?.subscription?.entity;
      const notes = subEntity?.notes || {};
      const organizationId = notes.organizationId;

      if (organizationId) {
        const current = await SubscriptionModel.findOneAndUpdate(
          { organizationId },
          { $set: { status: 'canceled', cancelAtPeriodEnd: true } },
          { returnDocument: 'after' }
        );
        await syncOrganizationBillingFields(
          organizationId,
          current?.planId?.replace(/^plan_/, '') || 'free',
          'canceled'
        );

        await AuditLogModel.create(auditEntry({
          organizationId,
          action: 'billing.subscription.canceled',
          resourceType: 'subscription',
          resourceId: subEntity?.id || 'razorpay_sub',
          details: { event: eventType },
        }));
      }
    }

    return res.status(200).json({ received: true });
  } catch (err: any) {
    return res.status(500).json({ error: 'Webhook processing error', message: err.message });
  }
});

export default router;
