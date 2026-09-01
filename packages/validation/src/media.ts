import { z } from 'zod';
import { objectIdSchema, paginationSchema } from './common';

export const mediaIdParamSchema = z.object({
  mediaId: objectIdSchema,
});

export const uploadSessionIdParamSchema = z.object({
  sessionId: objectIdSchema,
});

export const createUploadSessionSchema = z.object({
  originalFilename: z.string().min(1).max(255).trim(),
  mimeType: z.string().min(3).max(100).trim(),
  expectedSizeBytes: z.number().int().positive().max(500 * 1024 * 1024, 'File size exceeds maximum limit of 500MB'),
  checksum: z.string().trim().optional(),
});

export const completeUploadSessionSchema = z.object({
  checksum: z.string().trim().optional(),
  actualSizeBytes: z.number().int().positive().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  durationSeconds: z.number().positive().optional(),
});

export const mediaQuerySchema = paginationSchema.extend({
  mediaType: z.enum(['image', 'video', 'audio', 'document']).optional(),
  processingStatus: z.enum(['uploading', 'uploaded', 'processing', 'ready', 'failed', 'deleted']).optional(),
  search: z.string().optional(),
});

export type CreateUploadSessionInput = z.infer<typeof createUploadSessionSchema>;
export type CompleteUploadSessionInput = z.infer<typeof completeUploadSessionSchema>;
export type MediaQueryInput = z.infer<typeof mediaQuerySchema>;
