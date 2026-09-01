import { useQuery } from '@tanstack/react-query';
import { searchApi, type SearchResultItem } from '../../api/search';
import { useTenantStore } from '../../tenant/tenant-store';
import { queryKeys } from '../query-keys';

export function useGlobalSearch(query: string, category: string = 'all') {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery<SearchResultItem[]>({
    queryKey: queryKeys.search.global(orgId, wsId, query, category),
    queryFn: () => searchApi.query({ q: query, category }),
    enabled: Boolean(query.trim().length >= 2),
  });
}
