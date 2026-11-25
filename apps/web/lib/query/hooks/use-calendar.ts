import { useQuery } from '@tanstack/react-query';
import { calendarApi } from '../../api/calendar';
import { useTenantStore } from '../../tenant/tenant-store';
import { queryKeys } from '../query-keys';

export function useCalendarEvents(range: {
  from: string;
  to: string;
  status?: string;
  provider?: string;
  campaignId?: string;
  label?: string;
}) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.calendar.view(orgId, wsId, range),
    queryFn: () => calendarApi.getCalendarView(range),
    enabled: Boolean(orgId && wsId && range.from && range.to),
  });
}
