import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { BaseController } from '../../common/base/base-controller';
import { HealthCheckManager, createMongoCheck, createRedisCheck, createEncryptionCheck } from '@voxera/observability';
import { defaultCircuitBreakerRegistry } from '@voxera/utils';
import { queueMonitorService } from './queue-monitor.service';
import { getRedisClient } from '../../config/redis';
import { config } from '../../config/index';

export class AdminController extends BaseController {
  private healthManager: HealthCheckManager;

  constructor() {
    super();
    this.healthManager = new HealthCheckManager('voxera-api', '0.1.0');

    let redis: any = null;
    try {
      redis = getRedisClient();
    } catch {
      redis = null;
    }

    this.healthManager.register('mongodb', createMongoCheck(mongoose));
    this.healthManager.register('redis', createRedisCheck(redis));
    this.healthManager.register(
      'encryption',
      createEncryptionCheck(config.encryption.activeKeyVersion, config.encryption.keys)
    );
  }

  public getHealth = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const report = await this.healthManager.checkReadiness();
      this.ok(res, report);
    } catch (err) {
      next(err);
    }
  };

  public getMetricsSummary = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const queueStats = await queueMonitorService.getAllQueueStats();
      const circuitStats = defaultCircuitBreakerRegistry.getAllStats();
      const mem = process.memoryUsage();

      const totalQueued = queueStats.reduce((sum, q) => sum + q.waiting + q.delayed, 0);
      const totalActive = queueStats.reduce((sum, q) => sum + q.active, 0);
      const totalFailed = queueStats.reduce((sum, q) => sum + q.failed, 0);

      const summary = {
        timestamp: new Date().toISOString(),
        queues: {
          totalQueued,
          totalActive,
          totalFailed,
          queueBreakdown: queueStats,
        },
        circuits: circuitStats,
        system: {
          uptimeSeconds: Math.floor(process.uptime()),
          memoryHeapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
          memoryRssMb: Math.round(mem.rss / 1024 / 1024),
        },
      };

      this.ok(res, summary);
    } catch (err) {
      next(err);
    }
  };

  public getQueues = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await queueMonitorService.getAllQueueStats();
      this.ok(res, stats);
    } catch (err) {
      next(err);
    }
  };

  public getStuckJobs = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stuck = await queueMonitorService.detectStuckJobs();
      this.ok(res, stuck);
    } catch (err) {
      next(err);
    }
  };

  public getSystem = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const mem = process.memoryUsage();
      const cpu = process.cpuUsage();

      const info = {
        service: 'voxera-api',
        version: '0.1.0',
        environment: process.env.NODE_ENV || 'development',
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        pid: process.pid,
        uptimeSeconds: Math.floor(process.uptime()),
        memory: {
          heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
          heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024),
          rssMb: Math.round(mem.rss / 1024 / 1024),
          externalMb: Math.round(mem.external / 1024 / 1024),
        },
        cpu: {
          userTimeMs: Math.round(cpu.user / 1000),
          systemTimeMs: Math.round(cpu.system / 1000),
        },
        connections: {
          mongoReadyState: mongoose.connection.readyState,
          redisStatus: (getRedisClient?.() as any)?.status || 'ready',
        },
      };

      this.ok(res, info);
    } catch (err) {
      next(err);
    }
  };
}
