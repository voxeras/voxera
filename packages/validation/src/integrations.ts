import { z } from 'zod';

export const toggleIntegrationSchema = z.object({
  enabled: z.boolean(),
  config: z.record(z.unknown()).optional(),
});
