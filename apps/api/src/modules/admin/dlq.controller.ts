import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { dlqService } from './dlq.service';

export class DlqController extends BaseController {
  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const queue = req.query.queue as string | undefined;
      const start = parseInt(req.query.start as string, 10) || 0;
      const limit = parseInt(req.query.limit as string, 10) || 50;

      const jobs = await dlqService.listFailedJobs(queue, start, limit);
      this.ok(res, jobs);
    } catch (err) {
      next(err);
    }
  };

  public getJob = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { queueName, jobId } = req.params;
      const job = await dlqService.getJobDetails(queueName, jobId);
      this.ok(res, job);
    } catch (err) {
      next(err);
    }
  };

  public retry = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { queueName, jobId } = req.params;
      const result = await dlqService.retryJob(queueName, jobId);
      this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  public discard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { queueName, jobId } = req.params;
      const result = await dlqService.discardJob(queueName, jobId);
      this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  public bulkRetry = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { queueName, count } = req.body;
      const result = await dlqService.bulkRetry(queueName, count || 100);
      this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };
}
