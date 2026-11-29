import { z } from 'zod';

export const createListeningQuerySchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
  keywords: z.array(z.string().min(1)).min(1),
  excludedKeywords: z.array(z.string()).optional().default([]),
  matchTypes: z.array(z.enum(['keyword', 'hashtag', 'mention'])).optional().default(['keyword', 'hashtag', 'mention']),
  languages: z.array(z.string()).optional().default(['en']),
  providers: z.array(z.string()).min(1),
});

export const createListeningAlertSchema = z
  .object({
    queryId: z.string().optional(),
    streamId: z.string().optional(),
    name: z.string().min(2).max(100),
    thresholdType: z.enum(['volume_spike', 'negative_sentiment_spike', 'influencer_mention', 'relative_spike']),
    thresholdValue: z.number().min(1),
    evaluationWindowMinutes: z.number().min(5).max(1440).optional().default(60),
    channels: z.array(z.enum(['email', 'in_app', 'webhook'])).min(1),
  })
  .refine((value) => Boolean(value.queryId || value.streamId), {
    message: 'A stream is required',
    path: ['streamId'],
  });
