import { z } from 'zod';

export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ObjectId');

export const emailSchema = z.string().email().toLowerCase().trim();

export const slugSchema = z.string().min(2).max(63).regex(/^[a-z0-9-]+$/, 'Invalid slug format');

export const paginationSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).default(25),
  sort: z.string().optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
  includeTotal: z.boolean().optional()
});

export const offsetPaginationSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  pageSize: z.coerce.number().min(1).max(100).default(25),
  sort: z.string().optional(),
  order: z.enum(['asc', 'desc']).default('desc')
});

export const dateRangeSchema = z.object({
  start: z.coerce.date(),
  end: z.coerce.date()
}).refine(data => data.start <= data.end, {
  message: "Start date must be before or equal to end date",
  path: ["start"]
});
