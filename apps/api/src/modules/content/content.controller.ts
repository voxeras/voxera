import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { contentService } from './content.service';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';

export class ContentController extends BaseController {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const result = await contentService.createContentItem(
        req.user.id,
        req.tenantContext,
        req.body
      );
      this.created(res, result);
    } catch (error) {
      next(error);
    }
  }

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const result = await contentService.listContentItems(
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
      const { contentId } = req.params;
      const result = await contentService.getContentItem(req.tenantContext, contentId);
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { contentId } = req.params;
      const result = await contentService.updateContentItem(
        req.user.id,
        req.tenantContext,
        contentId,
        req.body
      );
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { contentId } = req.params;
      await contentService.deleteContentItem(req.user.id, req.tenantContext, contentId);
      this.ok(res, { message: 'Content item successfully deleted' });
    } catch (error) {
      next(error);
    }
  }

  async getVersions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { contentId } = req.params;
      const versions = await contentService.getContentVersions(req.tenantContext, contentId);
      this.ok(res, versions);
    } catch (error) {
      next(error);
    }
  }

  async getVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { contentId, version } = req.params;
      const ver = await contentService.getContentVersion(
        req.tenantContext,
        contentId,
        parseInt(version, 10)
      );
      this.ok(res, ver);
    } catch (error) {
      next(error);
    }
  }

  async restoreVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { contentId, version } = req.params;
      const result = await contentService.restoreContentVersion(
        req.user.id,
        req.tenantContext,
        contentId,
        parseInt(version, 10),
        req.body?.changeReason
      );
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async addNote(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const name = [req.user.firstName, req.user.lastName].filter(Boolean).join(' ') || req.user.email || 'Teammate';
      const note = await contentService.addTeamNote(
        req.user.id,
        name,
        req.tenantContext,
        req.params.contentId,
        req.body.text,
        req.body.mentionedUserId
      );
      this.created(res, note);
    } catch (error) {
      next(error);
    }
  }

  async submitForReview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { contentId } = req.params;
      const result = await contentService.submitForReview(
        req.user.id,
        req.tenantContext,
        contentId
      );
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async archive(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { contentId } = req.params;
      const result = await contentService.archiveContentItem(
        req.user.id,
        req.tenantContext,
        contentId
      );
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }
}

export const contentController = new ContentController();
