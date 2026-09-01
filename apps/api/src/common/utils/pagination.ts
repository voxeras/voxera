export interface PaginationParams {
  page: number;
  limit: number;
  sort?: string;
  order?: 'asc' | 'desc';
}

export function parsePaginationParams(query: Record<string, unknown>): PaginationParams {
  const page = Math.max(1, parseInt(String(query.page || '1'), 10) || 1);
  const limit = Math.max(1, Math.min(100, parseInt(String(query.limit || '20'), 10) || 20));
  const sort = typeof query.sort === 'string' ? query.sort : 'createdAt';
  const order = query.order === 'asc' ? 'asc' : 'desc';

  return { page, limit, sort, order };
}

export function buildMongoSort(sort: string, order: 'asc' | 'desc'): Record<string, 1 | -1> {
  return { [sort]: order === 'asc' ? 1 : -1 };
}

export function buildCursorFilter(
  cursor: string | null,
  sortField: string,
  order: 'asc' | 'desc'
): Record<string, unknown> {
  if (!cursor) return {};

  const op = order === 'asc' ? '$gt' : '$lt';
  return {
    [sortField]: { [op]: cursor },
  };
}
