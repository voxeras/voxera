import { z } from 'zod';
import { objectIdSchema } from './common';

export const reportBlockSchema = z.object({
  id: z.string(),
  type: z.enum(['metric', 'chart', 'table', 'text']),
  title: z.string().min(1),
  config: z.record(z.string(), z.unknown()).optional().default({}),
});

export const reportSectionSchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  description: z.string().optional(),
  blocks: z.array(reportBlockSchema).default([]),
});

export const createReportSchema = z.object({
  title: z.string().min(2).max(150),
  description: z.string().max(500).optional(),
  templateType: z.enum(['executive', 'monthly', 'content', 'engagement', 'campaign', 'custom']).optional().default('custom'),
  dateRange: z.string().optional().default('30d'),
  campaignId: objectIdSchema.nullable().optional(),
  sections: z.array(reportSectionSchema).optional().default([]),
});

export const reportScheduleSchema = z.object({
  frequency: z.enum(['daily', 'weekly', 'monthly']),
  time: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  dayOfWeek: z.number().min(0).max(6).optional(),
  dayOfMonth: z.number().min(1).max(31).optional(),
  recipients: z.array(z.string().email()).min(1),
  format: z.enum(['pdf', 'csv', 'json']).default('pdf'),
  enabled: z.boolean().default(true),
});
