import { z } from 'zod';
import { objectIdSchema } from './common';

export const linkPreviewIdParamSchema = z.object({
  previewId: objectIdSchema,
});

export const queryLinkPreviewSchema = z.object({
  url: z.string().url('A valid URL is required').max(2048),
});

export type QueryLinkPreviewInput = z.infer<typeof queryLinkPreviewSchema>;
