import { z } from 'zod';
import { emailSchema, objectIdSchema } from './common';

export const workspaceAssignmentSchema = z.object({
  workspaceId: objectIdSchema,
  workspaceRole: z.enum(['manager', 'editor', 'contributor', 'analyst', 'viewer']),
});

export const createInvitationSchema = z.object({
  email: emailSchema,
  orgRole: z.enum(['owner', 'admin', 'member']).default('member'),
  workspaceAssignments: z.array(workspaceAssignmentSchema).default([]),
});

export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;

export const invitationTokenParamSchema = z.object({
  token: z.string().min(1, 'Invitation token is required'),
});

export type InvitationTokenParam = z.infer<typeof invitationTokenParamSchema>;
