import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { SearchService } from './search.service';

export class SearchController extends BaseController {
  constructor(private readonly searchService: SearchService = new SearchService()) {
    super();
  }

  public query = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;

      // If faceted/advanced query parameters provided
      if (req.query.faceted === 'true' || req.query.resourceTypes) {
        const resourceTypes = req.query.resourceTypes
          ? Array.isArray(req.query.resourceTypes)
            ? (req.query.resourceTypes as any)
            : (req.query.resourceTypes as string).split(',')
          : undefined;

        const providers = req.query.providers
          ? Array.isArray(req.query.providers)
            ? (req.query.providers as any)
            : (req.query.providers as string).split(',')
          : undefined;

        const tags = req.query.tags
          ? Array.isArray(req.query.tags)
            ? (req.query.tags as any)
            : (req.query.tags as string).split(',')
          : undefined;

        const offset = parseInt(req.query.offset as string, 10) || 0;
        const limit = parseInt(req.query.limit as string, 10) || 20;

        const data = await this.searchService.advancedSearch({
          term: (req.query.q as string) || '',
          organizationId,
          workspaceId: workspaceId || undefined,
          resourceTypes,
          providers,
          tags,
          offset,
          limit,
        });

        this.ok(res, data);
      } else {
        const data = await this.searchService.search(
          organizationId,
          workspaceId || '',
          req.query as any
        );
        this.ok(res, data);
      }
    } catch (err) {
      next(err);
    }
  };
}

export const searchController = new SearchController();
