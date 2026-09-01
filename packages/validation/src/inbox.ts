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
});

export const cannedReplySchema = z.object({
  shortcut: z.string().min(2).max(30).startsWith('/'),
  title: z.string().min(2).max(100),
  content: z.string().min(1).max(2000),
});
