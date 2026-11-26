import { z } from 'zod';
import { loadStaffAuthConfig } from '@voxera/staff-auth';

const schema = z.object({
  NODE_ENV: z.string().default('development'),
  ADMIN_API_PORT: z.coerce.number().default(4100),
  MONGODB_URI: z.string().min(1),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  /** Where admin-web runs. Only needed when it isn't served by this process. */
  ADMIN_WEB_ORIGIN: z.string().default('http://localhost:3100'),
  /** Health URLs of the other services this console watches. */
  API_URL: z.string().default('http://localhost:4000'),
  OPS_API_URL: z.string().default('http://localhost:4200'),
  WEB_URL: z.string().default('http://localhost:3000'),
});

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const e = schema.parse(env);
  return {
    env: e.NODE_ENV,
    port: e.ADMIN_API_PORT,
    mongodbUri: e.MONGODB_URI,
    redisUrl: e.REDIS_URL,
    webOrigin: e.ADMIN_WEB_ORIGIN,
    services: [
      { name: 'Customer API', url: `${e.API_URL.replace(/\/$/, '')}/health` },
      { name: 'Ops API', url: `${e.OPS_API_URL.replace(/\/$/, '')}/health` },
      { name: 'Customer web', url: e.WEB_URL },
    ],
    staffAuth: loadStaffAuthConfig('admin', env),
  };
}

export type AdminConfig = ReturnType<typeof loadConfig>;
