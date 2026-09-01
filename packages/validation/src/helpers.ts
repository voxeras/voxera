import { z, ZodSchema } from 'zod';

export function createPaginatedResponseSchema<T extends ZodSchema>(itemSchema: T) {
  return z.object({
    success: z.literal(true),
    data: z.array(itemSchema),
    meta: z.object({
      pagination: z.object({
        limit: z.number(),
        hasMore: z.boolean(),
        nextCursor: z.string().optional(),
        prevCursor: z.string().optional(),
        total: z.number().optional()
      })
    })
  });
}

export function validateOrThrow<T>(schema: z.ZodSchema<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new Error(`Validation Error: ${result.error.message}`);
  }
  return result.data;
}
