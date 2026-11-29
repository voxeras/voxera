import { z } from 'zod';
import { objectIdSchema, paginationSchema } from './common';

export const publicationIdParamSchema = z.object({
  publicationId: objectIdSchema,
});

export const publicationContentParamSchema = z.object({
  contentId: objectIdSchema,
  publicationId: objectIdSchema,
});

export const threadItemSchema = z.object({
  position: z.number().int().min(0),
  text: z.string().default(''),
  mediaAssetIds: z.array(objectIdSchema).default([]),
  providerOptions: z.record(z.string(), z.unknown()).optional(),
});

export const publicationContentSchema = z.object({
  text: z.string().default(''),
  hashtags: z.array(z.string().trim()).default([]),
  linkUrl: z.string().url().nullable().optional(),
  linkPreviewId: objectIdSchema.nullable().optional(),
});

export const createPublicationSchema = z.object({
  contentItemId: objectIdSchema.optional(),
  contentId: objectIdSchema.optional(),
  socialProviderAccountId: objectIdSchema,
  targetType: z
    .enum(['post', 'reel', 'story', 'thread', 'carousel', 'short', 'pin', 'video', 'article'])
    .default('post'),
  content: publicationContentSchema.default({ text: '', hashtags: [] }),
  mediaAssetIds: z.array(objectIdSchema).default([]),
  thread: z.array(threadItemSchema).default([]),
  providerOptions: z.record(z.string(), z.unknown()).default({}),
  publicationMetadata: z.record(z.string(), z.unknown()).default({}),
});

export const createPublicationFromBodySchema = createPublicationSchema.refine(
  (data) => Boolean(data.contentItemId || data.contentId),
  { message: 'contentItemId is required', path: ['contentItemId'] }
);

export const updatePublicationSchema = z.object({
  targetType: z
    .enum(['post', 'reel', 'story', 'thread', 'carousel', 'short', 'pin', 'video', 'article'])
    .optional(),
  content: publicationContentSchema.partial().optional(),
  mediaAssetIds: z.array(objectIdSchema).optional(),
  thread: z.array(threadItemSchema).optional(),
  providerOptions: z.record(z.string(), z.unknown()).optional(),
  publicationMetadata: z.record(z.string(), z.unknown()).optional(),
});

export const publicationQuerySchema = paginationSchema.extend({
  contentItemId: objectIdSchema.optional(),
  socialProviderAccountId: objectIdSchema.optional(),
  provider: z.string().optional(),
  status: z
    .enum([
      'draft',
      'validating',
      'valid',
      'invalid',
      'pending_approval',
      'changes_requested',
      'approved',
      'ready',
      'scheduled',
      'paused',
      'publishing',
      'published',
      'failed',
      'retrying',
      'cancelled',
      'archived',
    ])
    .optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

export const bulkValidateSchema = z.object({
  publicationIds: z.array(objectIdSchema).min(1).max(50),
});

export const duplicatePublicationSchema = z.object({
  targetSocialProviderAccountId: objectIdSchema,
});

export const schedulePublicationSchema = z.object({
  scheduledAt: z.coerce.date(),
  timezone: z.string().min(1).default('UTC'),
});

export const importScheduleSchema = z.object({
  rows: z
    .array(
      z.object({
        text: z.string().max(5000).optional().default(''),
        date: z.string().max(40).optional().default(''),
        time: z.string().max(20).optional().default(''),
        timezone: z.string().max(80).optional().default('UTC'),
        accountId: z.string().max(64).optional().default(''),
      })
    )
    .min(1)
    .max(50),
});

export const reschedulePublicationSchema = z.object({
  scheduledAt: z.coerce.date(),
  timezone: z.string().min(1).optional(),
});

export const cancelPublicationSchema = z.object({
  reason: z.string().max(500).optional(),
});

export const retryPublicationSchema = z.object({
  reason: z.string().max(500).optional(),
});

export const publicationCalendarQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  provider: z.string().optional(),
  status: z.string().optional(),
  campaignId: objectIdSchema.optional(),
  label: z.string().trim().min(1).optional(),
});

export type CreatePublicationInput = z.infer<typeof createPublicationSchema>;
export type UpdatePublicationInput = z.infer<typeof updatePublicationSchema>;
export type PublicationQueryInput = z.infer<typeof publicationQuerySchema>;
export type SchedulePublicationInput = z.infer<typeof schedulePublicationSchema>;
export type ImportScheduleInput = z.infer<typeof importScheduleSchema>;
export type ReschedulePublicationInput = z.infer<typeof reschedulePublicationSchema>;
export type CancelPublicationInput = z.infer<typeof cancelPublicationSchema>;
export type RetryPublicationInput = z.infer<typeof retryPublicationSchema>;
export type PublicationCalendarQueryInput = z.infer<typeof publicationCalendarQuerySchema>;
