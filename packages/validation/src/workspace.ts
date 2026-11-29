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
      queueSlots: z
        .array(
          z.object({
            weekday: z.number().int().min(0).max(6),
            time: z.string().regex(/^\d{2}:\d{2}$/),
            paused: z.boolean().optional(),
          })
        )
        .max(21)
        .optional(),
      rssFeeds: z
        .array(
          z.object({
            url: z.string().url(),
            socialProviderAccountId: z.string().min(1),
            paused: z.boolean().optional(),
          })
        )
        .max(5)
        .optional(),
      hashtagGroups: z
        .array(
          z.object({
            name: z.string().trim().min(1).max(40),
            tags: z.array(z.string().trim().min(1).max(50)).min(1).max(30),
          })
        )
        .max(20)
        .optional(),
      bioLinks: z
        .array(
          z.object({
            title: z.string().trim().min(1).max(80),
            code: z.string().trim().min(1).max(32),
          })
        )
        .max(20)
        .optional(),
      bioText: z.string().max(280).optional(),
      bioAvatarUrl: z.string().max(2000).optional(),
      bioSocials: z
        .array(
          z.object({
            label: z.string().trim().min(1).max(40),
            url: z.string().url(),
          })
        )
        .max(12)
        .optional(),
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
      queueSlots: z
        .array(
          z.object({
            weekday: z.number().int().min(0).max(6),
            time: z.string().regex(/^\d{2}:\d{2}$/),
            paused: z.boolean().optional(),
          })
        )
        .max(21)
        .optional(),
      rssFeeds: z
        .array(
          z.object({
            url: z.string().url(),
            socialProviderAccountId: z.string().min(1),
            paused: z.boolean().optional(),
          })
        )
        .max(5)
        .optional(),
      hashtagGroups: z
        .array(
          z.object({
            name: z.string().trim().min(1).max(40),
            tags: z.array(z.string().trim().min(1).max(50)).min(1).max(30),
          })
        )
        .max(20)
        .optional(),
      bioLinks: z
        .array(
          z.object({
            title: z.string().trim().min(1).max(80),
            code: z.string().trim().min(1).max(32),
          })
        )
        .max(20)
        .optional(),
      bioText: z.string().max(280).optional(),
      bioAvatarUrl: z.string().max(2000).optional(),
      bioSocials: z
        .array(
          z.object({
            label: z.string().trim().min(1).max(40),
            url: z.string().url(),
          })
        )
        .max(12)
        .optional(),
    })
    .optional(),
});

export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;
