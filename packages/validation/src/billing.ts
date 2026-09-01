import { z } from 'zod';

export const updateSubscriptionSchema = z.object({
  planId: z.enum(['free', 'starter', 'pro', 'professional', 'business', 'enterprise']),
  paymentMethodId: z.string().optional(),
});

export const checkoutSessionSchema = z.object({
  priceId: z.string().optional(),
  planSlug: z.enum(['free', 'starter', 'pro', 'professional', 'business', 'enterprise']).optional().default('pro'),
  billingInterval: z.enum(['monthly', 'yearly']).optional().default('monthly'),
  gateway: z.enum(['stripe', 'razorpay', 'paypal', 'auto']).optional().default('auto'),
  currency: z.string().min(3).max(4).optional().default('USD'),
  countryCode: z.string().min(2).max(2).optional().default('US'),
  successUrl: z.string().url().optional(),
  cancelUrl: z.string().url().optional(),
});

export const portalSessionSchema = z.object({
  returnUrl: z.string().url().optional(),
});

export const cancelSubscriptionSchema = z.object({
  immediately: z.boolean().optional().default(false),
  reason: z.string().max(500).optional(),
});

export const resumeSubscriptionSchema = z.object({});

export const razorpayVerificationSchema = z.object({
  razorpay_payment_id: z.string().min(1),
  razorpay_order_id: z.string().optional(),
  razorpay_subscription_id: z.string().optional(),
  razorpay_signature: z.string().min(1),
  planSlug: z.string().optional(),
});
