import { z } from 'zod';
import { objectIdSchema } from './common';

export const socialProviderEnum = z.enum([
  'meta',
  'linkedin',
  'x',
  'youtube',
  'tiktok',
  'pinterest',
  'threads',
  'instagram',
  'facebook',
  'twitter',
  'bluesky',
  'reddit',
  'google_business',
  'mastodon',
  'whatsapp',
  'telegram',
]);

export const connectSocialQuerySchema = z.object({
  workspaceIds: z
    .union([z.string(), z.array(z.string())])
    .transform((val) => (Array.isArray(val) ? val : [val]))
    .optional(),
  scopes: z
    .union([z.string(), z.array(z.string())])
    .transform((val) => (Array.isArray(val) ? val : val.split(',')))
    .optional(),
  instance: z.string().trim().min(1).optional(),
  appReturn: z.enum(['1']).optional(),
});

export const telegramConnectSchema = z.object({
  botToken: z.string().trim().min(20),
  channel: z.string().trim().min(2),
});

export type ConnectSocialQueryInput = z.infer<typeof connectSocialQuerySchema>;

export const socialCallbackQuerySchema = z
  .object({
    code: z.string().min(1).optional(),
    state: z.string().min(1).optional(),
    error: z.string().optional(),
    error_description: z.string().optional(),
    error_reason: z.string().optional(),
    error_code: z.union([z.string(), z.number()]).optional(),
  })
  .passthrough()
  .refine((query) => Boolean(query.error) || (Boolean(query.code) && Boolean(query.state)), {
    message: 'Authorization code and state are required unless the provider returned an error',
  });

export type SocialCallbackQueryInput = z.infer<typeof socialCallbackQuerySchema>;

export const confirmConnectionSessionSchema = z.object({
  accountIds: z
    .array(z.string().min(1))
    .min(1, 'At least one discovered account must be selected'),
  workspaceAssignments: z
    .array(
      z.object({
        providerAccountId: z.string().min(1),
        workspaceIds: z.array(objectIdSchema).min(1, 'At least one workspace must be selected'),
      })
    )
    .optional(),
});

export type ConfirmConnectionSessionInput = z.infer<typeof confirmConnectionSessionSchema>;

export const assignWorkspaceAccountSchema = z.object({
  workspaceId: objectIdSchema,
});

export type AssignWorkspaceAccountInput = z.infer<typeof assignWorkspaceAccountSchema>;

export const socialProviderParamSchema = z.object({
  provider: socialProviderEnum,
});

export type SocialProviderParam = z.infer<typeof socialProviderParamSchema>;

export const socialAccountIdParamSchema = z.object({
  socialAccountId: objectIdSchema,
});

export type SocialAccountIdParam = z.infer<typeof socialAccountIdParamSchema>;

export const connectionSessionIdParamSchema = z.object({
  sessionId: objectIdSchema,
});

export type ConnectionSessionIdParam = z.infer<typeof connectionSessionIdParamSchema>;
