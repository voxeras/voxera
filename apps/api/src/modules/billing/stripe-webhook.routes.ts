import { Router, Request, Response, NextFunction } from 'express';
import { StripeWebhookEventModel } from '../../database/models/stripe-webhook-event.model';
import { SubscriptionModel } from '../../database/models/subscription.model';
import { BillingCustomerModel } from '../../database/models/billing-customer.model';
import { createStripeBillingProvider } from './stripe.provider';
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

  const provider = createStripeBillingProvider(
    config.stripe.secretKey || 'mock_key',
    config.stripe.webhookSecret
  );

  let event: { id: string; type: string; data: { object: Record<string, unknown> } };

  if (config.stripe.webhookSecret && sig && provider) {
    try {
      event = provider.verifyAndParseWebhook(rawBody, sig);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid signature';
      res.status(400).json({ error: msg });
      return;
    }
  } else {
    // In dev / test when no webhook secret is set, parse directly from body
    event = req.body;
    if (!event?.id || !event?.type) {
      res.status(400).json({ error: 'Missing event id or type' });
      return;
    }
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
        if (customerId) {
          const customer = await BillingCustomerModel.findOne({ providerCustomerId: customerId });
          if (customer) {
            await SubscriptionModel.updateOne(
              { organizationId: customer.organizationId },
              {
                $set: {
                  status: 'active',
                  subscriptionId: subscriptionId || undefined,
                  planId: 'plan_pro',
                  planName: 'Professional Plan',
                  priceMonthly: 79,
                  currentPeriodStart: new Date(),
                  currentPeriodEnd: new Date(Date.now() + 30 * 86400 * 1000),
                },
              },
              { upsert: true }
            );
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
            await SubscriptionModel.updateOne(
              { organizationId: customer.organizationId },
              {
                $set: {
                  status: event.type === 'customer.subscription.deleted' ? 'canceled' : (status || 'active'),
                  cancelAtPeriodEnd,
                },
              }
            );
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
