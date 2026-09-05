import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { BaseController } from '../../common/base/base-controller';
import { HealthCheckManager, createMongoCheck, createRedisCheck, createEncryptionCheck } from '@voxera/observability';
import { getRedisClient } from '../../config/redis';
import { config } from '../../config/index';

export class HealthController extends BaseController {
  private healthManager: HealthCheckManager;

  constructor() {
    super();
    this.healthManager = new HealthCheckManager('voxera-api', '0.1.0');

    this.healthManager.register('mongodb', createMongoCheck(mongoose));
    this.healthManager.register(
      'redis',
      createRedisCheck(() => {
        try {
          return getRedisClient();
        } catch {
          return null;
        }
      })
    );
    this.healthManager.register(
      'encryption',
      createEncryptionCheck(config.encryption.activeKeyVersion, config.encryption.keys)
    );
  }

  /**
   * General health status
   */
  public check = (_req: Request, res: Response): void => {
    const liveness = this.healthManager.checkLiveness();
    this.ok(res, {
      ...liveness,
      version: process.env.npm_package_version || '0.1.0',
    });
  };

  /**
   * GET /health/live — process liveness probe
   */
  public live = (_req: Request, res: Response): void => {
    const liveness = this.healthManager.checkLiveness();
    res.status(200).json({
      ...liveness,
      version: process.env.npm_package_version || '0.1.0',
    });
  };

  /**
   * GET /health/ready — deep dependency readiness probe
   */
  public ready = async (_req: Request, res: Response): Promise<void> => {
    const report = await this.healthManager.checkReadiness();
    const isHealthy = report.status === 'healthy' || report.status === 'degraded';

    const mongoStatus =
      report.dependencies.mongodb?.status === 'unhealthy' ? 'disconnected' : 'connected';
    const redisStatus =
      report.dependencies.redis?.status === 'unhealthy' ? 'disconnected' : 'connected';

    res.status(isHealthy ? 200 : 503).json({
      success: isHealthy,
      data: {
        ...report,
        mongodb: mongoStatus,
        redis: redisStatus,
      },
    });
  };
}
