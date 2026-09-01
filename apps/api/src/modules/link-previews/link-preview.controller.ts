import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { linkPreviewService } from './link-preview.service';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';

export class LinkPreviewController extends BaseController {
  async getPreview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { url } = req.query as { url: string };
      const preview = await linkPreviewService.getLinkPreview(url, req.tenantContext);
      this.ok(res, preview);
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { previewId } = req.params;
      const preview = await linkPreviewService.getById(previewId);
      this.ok(res, preview);
    } catch (error) {
      next(error);
    }
  }
}

export const linkPreviewController = new LinkPreviewController();
