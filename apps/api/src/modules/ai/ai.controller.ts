import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { AiService } from './ai.service';

export class AiController extends BaseController {
  constructor(private readonly aiService: AiService = new AiService()) {
    super();
  }

  public generate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { prompt, tone, targetPlatform, maxTokens } = req.body;
      const data = await this.aiService.generate(organizationId, req.user.id, prompt, {
        tone,
        targetPlatform,
        maxTokens,
      });
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public rewrite = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { text, tone } = req.body;
      const data = await this.aiService.rewrite(organizationId, req.user.id, text, tone);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public summarize = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { text } = req.body;
      const data = await this.aiService.summarize(organizationId, req.user.id, text);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public hashtags = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { text, count } = req.body;
      const data = await this.aiService.generateHashtags(organizationId, req.user.id, text, count);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public sentiment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { text } = req.body;
      const data = await this.aiService.classifySentiment(organizationId, req.user.id, text);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };
}
