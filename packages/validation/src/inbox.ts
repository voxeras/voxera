import { z } from 'zod';

export const listConversationsSchema = z.object({
  status: z.enum(['open', 'pending', 'resolved', 'closed', 'all']).optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent', 'all']).optional(),
  provider: z.string().optional(),
  assignedTo: z.string().optional(),
  unread: z.coerce.boolean().optional(),
  search: z.string().optional(),
});

export const sendMessageSchema = z.object({
  content: z.string().min(1).max(5000),
  isInternalNote: z.boolean().optional().default(false),
  attachments: z
    .array(
      z.object({
        type: z.enum(['image', 'video', 'file']),
        url: z.string().url(),
      })
    )
    .optional(),
});

export const updateConversationSchema = z.object({
  status: z.enum(['open', 'pending', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  assignedToUserId: z.string().nullable().optional(),
  tags: z.array(z.string()).optional(),
  notes: z.union([z.string().max(4000), z.array(z.string().max(4000))]).optional(),
  internalNotes: z.string().max(4000).optional(),
  dueAt: z.string().datetime().nullable().optional(),
  presence: z
    .object({
      userId: z.string().min(1),
      name: z.string().min(1).max(120),
    })
    .optional(),
});

export const setCommentHiddenSchema = z.object({
  hidden: z.boolean(),
});

export const bulkUpdateConversationsSchema = z
  .object({
    ids: z.array(z.string().min(1)).min(1).max(50),
    status: z.enum(['open', 'pending', 'resolved', 'closed']).optional(),
    assignedToUserId: z.string().nullable().optional(),
    dueAt: z.string().datetime().nullable().optional(),
  })
  .refine(
    (data) => data.status !== undefined || data.assignedToUserId !== undefined || data.dueAt !== undefined,
    { message: 'Choose a status, an assignee, or a due time.' }
  );

export const updateInboxContactSchema = z.object({
  stage: z.enum(['open', 'pending', 'waiting', 'resolved']).optional(),
  company: z.string().max(120).optional().nullable(),
  email: z.string().email().optional().nullable(),
  tags: z.array(z.string().max(40)).max(20).optional(),
  notes: z.array(z.string().max(4000)).max(20).optional(),
});

export const cannedReplySchema = z.object({
  shortcut: z.string().min(2).max(30).startsWith('/'),
  title: z.string().min(2).max(100),
  content: z.string().min(1).max(2000),
});
