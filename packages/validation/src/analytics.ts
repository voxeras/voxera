import { z } from 'zod';

export const analyticsQuerySchema = z.object({
  dateRange: z.enum(['7d', '14d', '30d', '90d', 'year', 'all']).optional().default('30d'),
  comparison: z.enum(['prev_period', 'prev_year', 'none']).optional().default('prev_period'),
  provider: z.string().optional(),
  socialProviderAccountId: z.string().optional(),
  granularity: z.enum(['hour', 'day', 'week', 'month']).optional().default('day'),
});

export type AnalyticsQueryInput = z.infer<typeof analyticsQuerySchema>;
