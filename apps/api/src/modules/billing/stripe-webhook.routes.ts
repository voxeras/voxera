import { Router, Request, Response, NextFunction } from 'express';
import { StripeWebhookEventModel } from '@voxera/db/models/stripe-webhook-event.model';
import { SubscriptionModel } from '@voxera/db/models/subscription.model';
import { BillingCustomerModel } from '@voxera/db/models/billing-customer.model';
import { createStripeBillingProvider } from './stripe.provider';
import { billingService } from './billing.service';
import { addonService } from './addon.service';
import { syncOrganizationBillingFields } from './entitlement.service';
import { config } from '../../config/index';

const router: Router = Router();

/**
 * POST /api/v1/webhooks/stripe
 * Ingests and processes Stripe webhook events idempotently.
 * Never throws 500 back to Stripe for operational errors; logs and marks failed.
 */
router.post('/', async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
  const sig = req.headers['stripe-signature'] as string | undefined;
  const rawBody = (req as any).rawBody || Buffer.from(JSON.stringify(req.body));

  if (!config.stripe.secretKey || !config.stripe.webhookSecret) {
    res.status(400).json({ error: 'Stripe webhooks are not configured' });
    return;
  }
  if (!sig) {
    res.status(400).json({ error: 'Missing Stripe signature' });
    return;
  }

  const provider = createStripeBillingProvider(config.stripe.secretKey, config.stripe.webhookSecret);
  if (!provider) {
    res.status(400).json({ error: 'Stripe webhooks are not configured' });
    return;
  }

  let event: { id: string; type: string; data: { object: Record<string, unknown> } };

  try {
    event = provider.verifyAndParseWebhook(rawBody, sig);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid signature';
    res.status(400).json({ error: msg });
    return;
  }

  // Idempotency: check if already processed
  const existing = await StripeWebhookEventModel.findOne({ eventId: event.id });
  if (existing && existing.processed) {
    res.status(200).json({ received: true, note: 'Already processed' });
    return;
  }

  // Save event record
  const webhookRecord = existing || (await StripeWebhookEventModel.create({
    eventId: event.id,
    type: event.type,
    processed: false,
  }));

  try {
    const obj = event.data?.object || {};

    switch (event.type) {
      case 'checkout.session.completed': {
        const customerId = obj.customer as string;
        const subscriptionId = obj.subscription as string;
        const metadata = (obj.metadata || {}) as Record<string, string>;
        if (customerId) {
          const customer = await BillingCustomerModel.findOne({ providerCustomerId: customerId });
          const organizationId = metadata.organizationId || customer?.organizationId;
          if (organizationId) {
            const existing = await SubscriptionModel.findOne({ organizationId, deletedAt: null });
            const planSlug = metadata.planSlug || existing?.planId?.replace(/^plan_/, '') || 'free';
            const currency = String(obj.currency || existing?.currency || 'usd').toUpperCase();
            const countryCode = metadata.countryCode || existing?.countryCode || 'US';
            await billingService.syncOrganizationPlan(
              organizationId,
              planSlug,
              currency,
              countryCode,
              'stripe'
            );
            if (subscriptionId) {
              await SubscriptionModel.updateOne(
                { organizationId },
                { $set: { subscriptionId, status: 'active' } }
              );
            }
          }
        }
        break;
      }

      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const customerId = obj.customer as string;
        const status = obj.status as string;
        const cancelAtPeriodEnd = Boolean(obj.cancel_at_period_end);

        if (customerId) {
          const customer = await BillingCustomerModel.findOne({ providerCustomerId: customerId });
          if (customer) {
            const nextStatus = event.type === 'customer.subscription.deleted' ? 'canceled' : (status || 'active');
            await SubscriptionModel.updateOne(
              { organizationId: customer.organizationId },
              {
                $set: {
                  status: nextStatus,
                  cancelAtPeriodEnd,
                },
              }
            );
            // Add-ons removed in Stripe (dashboard, portal) or ended with the subscription.
            const items = ((obj.items as { data?: Array<{ id: string; metadata?: Record<string, string> }> } | undefined)?.data) || [];
            await addonService.syncFromStripe(customer.organizationId, items, nextStatus === 'canceled', new Date(((event as { created?: number }).created || Date.now() / 1000) * 1000));
            if (nextStatus === 'canceled' || nextStatus === 'past_due' || nextStatus === 'active' || nextStatus === 'trialing') {
              const current = await SubscriptionModel.findOne({ organizationId: customer.organizationId });
              const planSlug = current?.planId?.replace(/^plan_/, '') || 'free';
              await syncOrganizationBillingFields(
                customer.organizationId,
                planSlug,
                nextStatus as 'active' | 'trialing' | 'past_due' | 'canceled'
              );
            }
          }
        }
        break;
      }

      case 'invoice.payment_failed': {
        const customerId = obj.customer as string;
        if (customerId) {
          const customer = await BillingCustomerModel.findOne({ providerCustomerId: customerId });
          if (customer) {
            await SubscriptionModel.updateOne(
              { organizationId: customer.organizationId },
              { $set: { status: 'past_due' } }
            );
            const current = await SubscriptionModel.findOne({ organizationId: customer.organizationId });
            await syncOrganizationBillingFields(
              customer.organizationId,
              current?.planId?.replace(/^plan_/, '') || 'free',
              'past_due'
            );
          }
        }
        break;
      }

      default:
        // Other events ignored cleanly
        break;
    }

    webhookRecord.processed = true;
    webhookRecord.processedAt = new Date();
    await webhookRecord.save();

    res.status(200).json({ received: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Processing error';
    webhookRecord.error = msg;
    await webhookRecord.save();
    res.status(200).json({ received: true, error: msg });
  }
});

export default router;
