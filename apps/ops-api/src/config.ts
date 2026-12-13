import { z } from 'zod';
import { loadStaffAuthConfig } from '@voxera/staff-auth';

const schema = z.object({
  NODE_ENV: z.string().default('development'),
  OPS_API_PORT: z.coerce.number().default(4200),
  MONGODB_URI: z.string().min(1),
  OPS_WEB_ORIGIN: z.string().default('http://localhost:3200'),
});

/** `KEY=` with nothing after it means "not set", as it does for the other services. */
const withoutEmpty = (env: NodeJS.ProcessEnv) => Object.fromEntries(Object.entries(env).filter(([, v]) => v !== ''));

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const e = schema.parse(withoutEmpty(env));
  return { env: e.NODE_ENV, port: e.OPS_API_PORT, mongodbUri: e.MONGODB_URI, webOrigin: e.OPS_WEB_ORIGIN, staffAuth: loadStaffAuthConfig('ops', env) };
}
