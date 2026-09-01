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
});

export type ConnectSocialQueryInput = z.infer<typeof connectSocialQuerySchema>;

export const socialCallbackQuerySchema = z.object({
  code: z.string().min(1, 'Authorization code is required'),
  state: z.string().min(1, 'OAuth state is required'),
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
    .min(1, 'Workspace assignments are required for confirmed accounts'),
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
