import type { ApiResponse, ApiMeta, PaginationMeta } from '@voxera/types';

export function success<T>(data: T, meta?: ApiMeta): ApiResponse<T> {
  return {
    success: true,
    data,
    ...(meta && { meta }),
  };
}

export function paginated<T>(data: T[], pagination: PaginationMeta): ApiResponse<T[]> {
  return {
    success: true,
    data,
    meta: {
      pagination,
    },
  };
}

export function noContent(): void {
  return;
}
