import { z } from 'zod';
import { objectIdSchema, paginationSchema } from './common';

export const contentIdParamSchema = z.object({
  contentId: objectIdSchema,
});

export const contentVersionParamSchema = z.object({
  contentId: objectIdSchema,
  version: z.coerce.number().int().positive(),
});

export const createContentItemSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title too long').trim(),
  contentType: z.enum(['post', 'campaign', 'draft', 'template']).default('post'),
  campaignId: objectIdSchema.nullable().optional(),
  labels: z.array(z.string().trim()).default([]),
  tags: z.array(z.string().trim()).default([]),
  notes: z.string().max(2000).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
});

export const updateContentItemSchema = z.object({
  title: z.string().min(1).max(200).trim().optional(),
  contentType: z.enum(['post', 'campaign', 'draft', 'template']).optional(),
  campaignId: objectIdSchema.nullable().optional(),
  labels: z.array(z.string().trim()).optional(),
  tags: z.array(z.string().trim()).optional(),
  notes: z.string().max(2000).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  changeReason: z.string().max(500).optional(),
});

export const contentQuerySchema = paginationSchema.extend({
  status: z.enum(['draft', 'in_review', 'changes_requested', 'approved', 'ready', 'archived', 'deleted']).optional(),
  contentType: z.enum(['post', 'campaign', 'draft', 'template']).optional(),
  campaignId: objectIdSchema.optional(),
  createdBy: objectIdSchema.optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  search: z.string().optional(),
});

export const submitForReviewSchema = z.object({
  workflowId: objectIdSchema.optional(),
  notes: z.string().max(1000).optional(),
});

export const contentNoteSchema = z.object({
  text: z.string().trim().min(1).max(1000),
  mentionedUserId: z.string().trim().min(1).optional(),
});

export const restoreVersionSchema = z.object({
  changeReason: z.string().max(500).optional(),
});

export type CreateContentItemInput = z.infer<typeof createContentItemSchema>;
export type UpdateContentItemInput = z.infer<typeof updateContentItemSchema>;
export type ContentQueryInput = z.infer<typeof contentQuerySchema>;
