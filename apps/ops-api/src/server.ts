import path from 'path';
import { connectMongo, disconnectMongo } from '@voxera/db';
import { loadConfig } from './config';
import { createOpsApp } from './app';
import { logger } from './logger';
import { errorReporter } from './error-reporter';
import { reportProcessErrors } from '@voxera/utils';

reportProcessErrors(errorReporter, process, (err) => logger.fatal({ err }, 'Uncaught error'));
import { startSlaWatch } from './modules/tickets/sla';

async function main() {
  const config = loadConfig();
  // Writes and detail screens use the primary; list and overview queries opt into replicas.
  await connectMongo({ uri: config.mongodbUri, readPreference: 'primary', maxPoolSize: 10, logger });
  const app = createOpsApp({ staffAuth: config.staffAuth, webOrigin: config.webOrigin, staticDir: path.resolve(__dirname, '../../ops-web/dist') });
  const server = app.listen(config.port, () => logger.info({ port: config.port }, 'ops-api listening'));
  // Marks support SLA breaches and alerts Slack (ALERT_SLACK_WEBHOOK_URL) once per breach.
  const stopSlaWatch = startSlaWatch();
  const shutdown = async () => {
    stopSlaWatch();
    server.close();
    await disconnectMongo();
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  logger.fatal({ err }, 'ops-api failed to start');
  process.exit(1);
});
