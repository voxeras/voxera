import { z } from 'zod';
import { slugSchema } from './common';

export const createWorkspaceSchema = z.object({
  name: z.string().min(2, 'Workspace name must be at least 2 characters').max(100).trim(),
  slug: slugSchema.optional(),
  description: z.string().max(500).optional().nullable(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Must be a valid hex color').optional().nullable(),
  settings: z
    .object({
      timezone: z.string().optional(),
      defaultApprovalWorkflowId: z.string().optional().nullable(),
    })
    .optional(),
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;

export const updateWorkspaceSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  description: z.string().max(500).optional().nullable(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().nullable(),
  settings: z
    .object({
      timezone: z.string().optional(),
      defaultApprovalWorkflowId: z.string().optional().nullable(),
    })
    .optional(),
});

export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;
