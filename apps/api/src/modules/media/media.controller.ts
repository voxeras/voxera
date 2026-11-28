import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { mediaService } from './media.service';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { BadRequestError } from '../../common/errors';
import { storageService } from '../../common/services/storage.service';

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

  async updateAltText(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const asset = await mediaService.updateAltText(req.tenantContext, req.params.mediaId, req.body.altText ?? '');
      this.ok(res, asset);
    } catch (error) {
      next(error);
    }
  }

  async content(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const asset = await mediaService.getMediaAsset(req.tenantContext, req.params.mediaId);
      if (asset.mediaType !== 'image') throw new BadRequestError('Only images can be opened in the editor');
      const { body, contentType } = await storageService.getObjectBytes(asset.storageKey);
      res.setHeader('Content-Type', contentType || asset.mimeType || 'application/octet-stream');
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.send(body);
    } catch (error) {
      next(error);
    }
  }

  async studioSave(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const dataUrl = String(req.body.dataUrl || '');
      const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (!match) {
        throw new Error('Studio needs a cropped image.');
      }
      const asset = await mediaService.createAssetFromBuffer(req.user.id, req.tenantContext, {
        filename: String(req.body.filename || 'studio.png'),
        mimeType: match[1],
        body: Buffer.from(match[2], 'base64'),
      });
      if (req.body.caption) {
        asset.metadata = { ...(asset.metadata || {}), caption: String(req.body.caption), studio: true };
        await asset.save();
      }
      // Include the read URL so the editor's copy can be shown and attached straight away.
      this.created(res, { ...asset.toObject(), url: storageService.getReadUrl(asset.storageKey) });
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
