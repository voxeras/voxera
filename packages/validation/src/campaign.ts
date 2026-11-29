import { z } from 'zod';
import { objectIdSchema } from './common';

export const createCampaignSchema = z.object({
  name: z.string().min(1).max(120).trim(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
});

export const campaignIdParamSchema = z.object({
  campaignId: objectIdSchema,
});

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;
