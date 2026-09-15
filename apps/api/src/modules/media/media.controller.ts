import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { mediaService } from './media.service';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';

export class MediaController extends BaseController {
  async createUploadSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const session = await mediaService.createUploadSession(
        req.user.id,
        req.tenantContext,
        req.body
      );

      const sessionObj = session.toObject ? session.toObject() : session;
      const responseData = {
        ...sessionObj,
        sessionId: session._id.toString(),
        id: session._id.toString(),
        uploadUrl: session.presignedUploadUrl,
        presignedUploadUrl: session.presignedUploadUrl,
        uploadHeaders: session.uploadHeaders || { 'Content-Type': session.mimeType },
        expiresInSeconds: 900,
      };

      this.created(res, responseData);
    } catch (error) {
      next(error);
    }
  }

  async getUploadSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const sessionId = req.params.sessionId || req.query.sessionId as string;
      const session = await mediaService.getUploadSession(req.tenantContext, sessionId);
      this.ok(res, session);
    } catch (error) {
      next(error);
    }
  }

  async completeUploadSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const sessionId = req.params.sessionId || req.body?.sessionId || req.body?.id || req.body?._id;
      const asset = await mediaService.completeUploadSession(
        req.user.id,
        req.tenantContext,
        sessionId,
        req.body
      );
      this.created(res, asset);
    } catch (error) {
      next(error);
    }
  }

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const result = await mediaService.listMediaAssets(
        req.tenantContext,
        req.query as any
      );
      this.ok(res, result.items, {
        pagination: {
          limit: Number(req.query.limit) || 25,
          hasMore: result.hasMore,
          nextCursor: result.nextCursor || undefined,
          total: result.total,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { mediaId } = req.params;
      const asset = await mediaService.getMediaAsset(req.tenantContext, mediaId);
      this.ok(res, asset);
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { mediaId } = req.params;
      await mediaService.deleteMediaAsset(req.user.id, req.tenantContext, mediaId);
      this.ok(res, { message: 'Media asset successfully deleted' });
    } catch (error) {
      next(error);
    }
  }
}

export const mediaController = new MediaController();
