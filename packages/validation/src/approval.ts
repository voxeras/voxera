import { z } from 'zod';
import { objectIdSchema, paginationSchema } from './common';

export const workflowIdParamSchema = z.object({
  workflowId: objectIdSchema,
});

export const approvalRequestIdParamSchema = z.object({
  requestId: objectIdSchema,
});

export const actorDefinitionSchema = z.object({
  // BUG-008 FIX: Clear enum values with helpful error message
  type: z.enum(['user', 'org_role', 'workspace_role'], {
    errorMap: () => ({
      message:
        "Actor type must be 'user' (specific user by ID), 'org_role' (e.g. 'owner','admin','member'), or 'workspace_role' (e.g. 'manager','editor','contributor')",
    }),
  }),
  id: z.string().min(1, 'Actor id is required (userId, org role name, or workspace role name)').trim(),
});

export const workflowStepConfigSchema = z.object({
  sequence: z.number().int().min(1),
  name: z.string().min(1).max(100).trim(),
  mode: z.enum(['sequential', 'parallel']).default('sequential'),
  assignedActors: z.array(actorDefinitionSchema).min(1, 'At least one actor must be assigned to each step'),
  requiredApprovals: z.number().int().min(1).default(1),
});

export const createApprovalWorkflowSchema = z.object({
  name: z.string().min(1).max(100).trim(),
  description: z.string().max(500).optional(),
  workspaceId: objectIdSchema.nullable().optional(),
  appliesTo: z
    .object({
      contentTypes: z.array(z.string()).optional(),
      workspaceIds: z.array(objectIdSchema).optional(),
    })
    .default({}),
  steps: z.array(workflowStepConfigSchema).min(1, 'At least one step is required in a workflow'),
});

export const updateApprovalWorkflowSchema = z.object({
  name: z.string().min(1).max(100).trim().optional(),
  description: z.string().max(500).nullable().optional(),
  status: z.enum(['active', 'inactive', 'archived']).optional(),
  appliesTo: z
    .object({
      contentTypes: z.array(z.string()).optional(),
      workspaceIds: z.array(objectIdSchema).optional(),
    })
    .optional(),
  steps: z.array(workflowStepConfigSchema).min(1).optional(),
});

export const createApprovalRequestSchema = z.object({
  workflowId: objectIdSchema.optional(),
  contentVersion: z.number().int().positive().optional(),
  notes: z.string().max(1000).optional(),
});

export const submitApprovalActionSchema = z.object({
  action: z.enum(['approve', 'approved', 'reject', 'rejected', 'changes_requested', 'cancelled']),
  comment: z.string().max(1000).nullable().optional(),
});

export const approvalQuerySchema = paginationSchema.extend({
  status: z.enum(['pending', 'approved', 'rejected', 'changes_requested', 'cancelled', 'superseded']).optional(),
  contentItemId: objectIdSchema.optional(),
  workflowId: objectIdSchema.optional(),
  requestedBy: objectIdSchema.optional(),
});

export type CreateApprovalWorkflowInput = z.infer<typeof createApprovalWorkflowSchema>;
export type UpdateApprovalWorkflowInput = z.infer<typeof updateApprovalWorkflowSchema>;
export type CreateApprovalRequestInput = z.infer<typeof createApprovalRequestSchema>;
export type SubmitApprovalActionInput = z.infer<typeof submitApprovalActionSchema>;
export type ApprovalQueryInput = z.infer<typeof approvalQuerySchema>;
