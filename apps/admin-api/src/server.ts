import path from 'path';
import Redis from 'ioredis';
import { connectMongo, disconnectMongo } from '@voxera/db';
import { loadConfig } from './config';
import { createAdminApp } from './app';
import { QueueService } from './modules/queues/queue.service';
import { HealthService } from './modules/health/health.service';
import { logger } from './logger';

async function main() {
  const config = loadConfig();
  await connectMongo({ uri: config.mongodbUri, readPreference: 'primary', maxPoolSize: 10, logger });
  const redis = new Redis(config.redisUrl, { maxRetriesPerRequest: 2, lazyConnect: false });
  redis.on('error', (err) => logger.warn({ err }, 'Redis error'));

  const queues = QueueService.forRedis(config.redisUrl);
  const app = createAdminApp({
    staffAuth: config.staffAuth,
    webOrigin: config.webOrigin,
    queues,
    health: new HealthService(redis, config.services),
    staticDir: path.resolve(__dirname, '../../admin-web/dist'),
  });

  const server = app.listen(config.port, () => logger.info({ port: config.port }, 'admin-api listening'));

  const shutdown = async () => {
    server.close();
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
