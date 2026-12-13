import { createApp } from './app';
import { config } from './config/index';
import { connectDatabase, disconnectDatabase } from './config/database';
import { connectRedis, disconnectRedis } from './config/redis';
import { logger } from './common/utils/logger';
import { errorReporter } from './common/utils/error-reporter';
import { reportProcessErrors } from '@voxera/utils';
import { latencyRecorder } from './common/middleware/latency-recorder';
import { closeQueues } from './common/services/job-queue';

reportProcessErrors(errorReporter, process, (err) => logger.fatal({ err }, 'Uncaught error'));

async function bootstrap() {
  try {
    logger.info('Starting server bootstrap process...');

    // Initialize databases and external services
    await connectDatabase();
    await connectRedis();

    // Create the express application AFTER async deps are ready
    const app = createApp();

    latencyRecorder.start();
    const server = app.listen(config.port, () => {
      logger.info(`Server is listening on port ${config.port} in ${config.nodeEnv} mode`);
    });

    // Graceful shutdown handling
    const gracefulShutdown = async (signal: string) => {
      logger.info(`Received ${signal}. Starting graceful shutdown...`);
      
      server.close(async (err) => {
        if (err) {
          logger.error({ err }, 'Error during server close');
        } else {
          logger.info('HTTP server closed');
        }

        try {
          await latencyRecorder.stop().catch(() => undefined);
          await closeQueues();
          await disconnectRedis();
          await disconnectDatabase();
          logger.info('Graceful shutdown completed successfully');
          process.exit(0);
        } catch (error) {
          logger.error({ error }, 'Error during graceful shutdown dependencies');
          process.exit(1);
        }
      });

      // Force shutdown if graceful taking too long
      setTimeout(() => {
        logger.error('Could not close connections in time, forcefully shutting down');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  } catch (error) {
    logger.fatal({ error }, 'Failed to bootstrap server');
    process.exit(1);
  }
}

bootstrap();
