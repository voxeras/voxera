import path from 'path';
import Redis from 'ioredis';
import { connectMongo, disconnectMongo } from '@voxera/db';
import { loadConfig } from './config';
import { createAdminApp } from './app';
import { QueueService } from './modules/queues/queue.service';
import { HealthService } from './modules/health/health.service';
import { Monitor } from './modules/monitoring/monitor';
import { Pager } from './modules/monitoring/pager';
import { SloReporter, SloService } from './modules/slo/slo.service';
import { logger } from './logger';
import { errorReporter } from './error-reporter';
import { reportProcessErrors } from '@voxera/utils';

reportProcessErrors(errorReporter, process, (err) => logger.fatal({ err }, 'Uncaught error'));

async function main() {
  const config = loadConfig();
  await connectMongo({ uri: config.mongodbUri, readPreference: 'primary', maxPoolSize: 10, logger });
  const redis = new Redis(config.redisUrl, { maxRetriesPerRequest: 2, lazyConnect: false });
  redis.on('error', (err) => logger.warn({ err }, 'Redis error'));

  const queues = QueueService.forRedis(config.redisUrl);
  const health = new HealthService(redis, config.services);
  const pager = new Pager({ ...config.pager, adminUrl: config.adminUrl, logger });
  const monitor = new Monitor({ redis, health, queues, alertWebhookUrl: config.alertWebhookUrl, adminUrl: config.adminUrl, logger, pager });
  if (config.monitorEnabled && !pager.enabled) logger.info('No PagerDuty or Opsgenie key: outages alert Slack only');
  if (config.monitorEnabled) monitor.start();
  const slo = new SloService(queues);
  const sloReporter = new SloReporter({ slo, redis, alertWebhookUrl: config.alertWebhookUrl, adminUrl: config.adminUrl, logger });
  if (config.monitorEnabled) sloReporter.start();
  const app = createAdminApp({
    staffAuth: config.staffAuth,
    webOrigin: config.webOrigin,
    queues,
    health,
    slo,
    staticDir: path.resolve(__dirname, '../../admin-web/dist'),
    // Same channel the customer API listens on (apps/api/src/common/vendors/registry.ts).
    publishVendorChange: async () => {
      await redis.publish('vendors:changed', String(Date.now())).catch(() => undefined);
    },
  });

  const server = app.listen(config.port, () => logger.info({ port: config.port }, 'admin-api listening'));

  const shutdown = async () => {
    server.close();
    monitor.stop();
    sloReporter.stop();
    await queues.close();
    redis.disconnect();
    await disconnectMongo();
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  logger.fatal({ err }, 'admin-api failed to start');
  process.exit(1);
});
