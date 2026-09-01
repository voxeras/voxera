import { z } from 'zod';
import { objectIdSchema } from './common';

export const updateOrgMemberSchema = z.object({
  orgRole: z.enum(['owner', 'admin', 'member']).optional(),
  status: z.enum(['active', 'suspended']).optional(),
});

export type UpdateOrgMemberInput = z.infer<typeof updateOrgMemberSchema>;

export const addWorkspaceMemberSchema = z.object({
  userId: objectIdSchema,
  workspaceRole: z.enum(['manager', 'editor', 'contributor', 'analyst', 'viewer']),
});

export type AddWorkspaceMemberInput = z.infer<typeof addWorkspaceMemberSchema>;

export const updateWorkspaceMemberSchema = z.object({
  workspaceRole: z.enum(['manager', 'editor', 'contributor', 'analyst', 'viewer']),
});

export type UpdateWorkspaceMemberInput = z.infer<typeof updateWorkspaceMemberSchema>;
