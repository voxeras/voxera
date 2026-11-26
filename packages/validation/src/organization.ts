import { z } from 'zod';
import { emailSchema, slugSchema, objectIdSchema } from './common';

export const createOrganizationSchema = z.object({
  name: z.string().min(2, 'Organization name must be at least 2 characters').max(100).trim(),
  slug: slugSchema.optional(),
  logo: z.string().url().optional().nullable(),
  industry: z.string().max(100).optional().nullable(),
  website: z.string().url().optional().nullable(),
  billingEmail: emailSchema.optional(),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;

export const updateOrganizationSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  logo: z.string().url().optional().nullable(),
  industry: z.string().max(100).optional().nullable(),
  website: z.string().url().optional().nullable(),
  billingEmail: emailSchema.optional(),
  settings: z
    .object({
      defaultTimezone: z.string().optional(),
      defaultLocale: z.string().optional(),
      features: z.record(z.boolean()).optional(),
    })
    .optional(),
  branding: z
    .object({
      displayName: z.string().trim().max(60).optional().nullable(),
      primaryColor: z
        .string()
        .regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit hex color like #4F46E5')
        .optional()
        .nullable(),
      hidePoweredBy: z.boolean().optional(),
    })
    .optional(),
});

export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;

export const transferOwnershipSchema = z.object({
  newOwnerUserId: objectIdSchema,
});

export type TransferOwnershipInput = z.infer<typeof transferOwnershipSchema>;
