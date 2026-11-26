import { z } from 'zod';
import { loadStaffAuthConfig } from '@voxera/staff-auth';

const schema = z.object({
  NODE_ENV: z.string().default('development'),
  OPS_API_PORT: z.coerce.number().default(4200),
  MONGODB_URI: z.string().min(1),
  OPS_WEB_ORIGIN: z.string().default('http://localhost:3200'),
});

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const e = schema.parse(env);
  return { env: e.NODE_ENV, port: e.OPS_API_PORT, mongodbUri: e.MONGODB_URI, webOrigin: e.OPS_WEB_ORIGIN, staffAuth: loadStaffAuthConfig('ops', env) };
}
