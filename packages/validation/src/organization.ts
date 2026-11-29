import { z } from 'zod';
import { emailSchema, slugSchema, objectIdSchema } from './common';

import { BRAND_KIT_FONTS } from '@voxera/constants';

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
      features: z.record(z.string(), z.boolean()).optional(),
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
  brandKit: z
    .object({
      colors: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use 6-digit hex colors like #4F46E5')).max(8).optional(),
      logoDataUrl: z
        .string()
        .max(420_000, 'Logo must be under 300 KB')
        .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/, 'Logo must be a PNG, JPEG or WebP image')
        .optional()
        .nullable(),
      headingFont: z.enum(BRAND_KIT_FONTS).optional(),
      bodyFont: z.enum(BRAND_KIT_FONTS).optional(),
    })
    .optional(),
});

export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;

export const transferOwnershipSchema = z.object({
  newOwnerUserId: objectIdSchema,
});

export type TransferOwnershipInput = z.infer<typeof transferOwnershipSchema>;
