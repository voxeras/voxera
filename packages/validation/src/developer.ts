import { z } from 'zod';

export const createApiKeySchema = z.object({
  name: z.string().min(2).max(100),
  scopes: z.array(z.string()).min(1),
  expiresInDays: z.number().min(1).max(365).optional(),
});

export const createWebhookEndpointSchema = z.object({
  url: z.string().url().refine((u) => u.startsWith('https://'), {
    message: 'Webhook URL must use HTTPS',
  }),
  description: z.string().max(500).optional(),
  subscribedEvents: z.array(z.string()).min(1),
});
