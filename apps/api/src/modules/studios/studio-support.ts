import { ProviderRequestError } from '@voxera/social';
import { AnalyticsMetricModel } from '@voxera/db/models/analytics-metric.model';
import { AppError } from '../../common/errors/app-error';
import type { SocialProviderType } from '@voxera/types';

const CACHE_MS = 6 * 60 * 60 * 1000;

export class StudioApiError extends AppError {
  constructor(message: string, statusCode = 502, details?: unknown) {
    super(message, statusCode, 'STUDIO_API_ERROR', true, details);
  }
}

export async function runStudio<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ProviderRequestError) {
      const status = error.status >= 400 && error.status < 500 ? error.status : 502;
      throw new StudioApiError(error.message, status, error.details);
    }
    throw error;
  }
}

export async function cachedStudioReport(options: {
  organizationId: string;
  workspaceId: string;
  accountId: string;
  provider: string;
  cacheKey: string;
  refresh?: boolean;
  load: () => Promise<Record<string, unknown>>;
}) {
  if (!options.refresh) {
    const cached = await AnalyticsMetricModel.findOne({
      organizationId: options.organizationId,
      socialProviderAccountId: options.accountId,
      provider: options.provider as SocialProviderType,
      metric: 'studio_report',
      entityId: options.cacheKey,
      deletedAt: null,
    }).sort({ collectedAt: -1 });
    const collectedAt = cached?.collectedAt ? new Date(cached.collectedAt).getTime() : 0;
    if (cached && Date.now() - collectedAt < CACHE_MS) {
      return { ...((cached as any).payload || {}), cached: true };
    }
  }

  const payload = await options.load();
  await AnalyticsMetricModel.findOneAndUpdate(
    {
      organizationId: options.organizationId,
      workspaceId: options.workspaceId || options.organizationId,
      socialProviderAccountId: options.accountId,
      provider: options.provider as SocialProviderType,
      metric: 'studio_report',
      entityId: options.cacheKey,
    },
    {
      $set: {
        entityType: 'account',
        value: Array.isArray(payload.rows) ? (payload.rows as unknown[]).length : 1,
        measuredAt: new Date(),
        collectedAt: new Date(),
        payload,
        deletedAt: null,
      },
    },
    { upsert: true }
  );
  return { ...payload, cached: false };
}
