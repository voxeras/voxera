import { z } from 'zod';

export const toggleIntegrationSchema = z.object({
  enabled: z.boolean(),
  config: z.record(z.string(), z.unknown()).optional(),
});

export const saveIntegrationSchema = z.object({
  destination: z.string().min(8).max(2000),
  signingSecret: z.string().max(200).optional(),
  /** Extra fields some integrations need (e.g. Zendesk subdomain and agent email). */
  fields: z.record(z.string(), z.string().max(500)).optional(),
});
