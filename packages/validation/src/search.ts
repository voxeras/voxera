import { z } from 'zod';

export const globalSearchSchema = z.object({
  q: z.string().min(1).max(200),
  category: z.string().optional().default('all'),
  limit: z.coerce.number().min(1).max(100).optional().default(20),
  cursor: z.string().optional(),
});
