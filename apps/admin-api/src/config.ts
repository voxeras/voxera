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
  /** Slack incoming webhook for component up/down alerts. Optional. */
  ALERT_SLACK_WEBHOOK_URL: z.string().url().optional(),
  /** Pages on-call when a component goes down (SEV-1). Set one or both; empty = Slack only. */
  PAGERDUTY_ROUTING_KEY: z.string().optional(),
  OPSGENIE_API_KEY: z.string().optional(),
  OPSGENIE_API_URL: z.string().url().optional(),
  /** Public URL of this console, linked from alerts. */
  ADMIN_PUBLIC_URL: z.string().optional(),
  /** Set to false to run the API without the minute-by-minute monitor (e.g. in tests). */
  MONITOR_ENABLED: z.enum(['true', 'false']).default('true'),
});

/** `KEY=` with nothing after it means "not set", as it does for the other services. */
const withoutEmpty = (env: NodeJS.ProcessEnv) => Object.fromEntries(Object.entries(env).filter(([, v]) => v !== ''));

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const e = schema.parse(withoutEmpty(env));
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
    alertWebhookUrl: e.ALERT_SLACK_WEBHOOK_URL,
    pager: { pagerDutyRoutingKey: e.PAGERDUTY_ROUTING_KEY || undefined, opsgenieApiKey: e.OPSGENIE_API_KEY || undefined, opsgenieApiUrl: e.OPSGENIE_API_URL },
    adminUrl: e.ADMIN_PUBLIC_URL || e.ADMIN_WEB_ORIGIN,
    monitorEnabled: e.MONITOR_ENABLED === 'true',
  };
}

export type AdminConfig = ReturnType<typeof loadConfig>;
