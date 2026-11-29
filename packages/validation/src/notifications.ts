import { z } from 'zod';

export const listNotificationsSchema = z.object({
  category: z.string().optional(),
  unreadOnly: z.coerce.boolean().optional(),
  limit: z.coerce.number().min(1).max(100).optional().default(20),
  cursor: z.string().optional(),
});

export const updateNotificationPreferencesSchema = z.object({
  emailNotifications: z.boolean().optional(),
  inAppNotifications: z.boolean().optional(),
  categories: z.record(z.string(), z.boolean()).optional(),
});
