import { useQuery } from '@tanstack/react-query';
import { api, ErrorState, Loading, PageHeader, Pill, Table, Td, formatDate } from '@voxera/console-ui';

interface AuditRow { _id: string; staffEmail?: string; console: 'admin' | 'ops'; action: string; targetType?: string; targetId?: string; ip?: string; createdAt: string }

export function AuditPage() {
  const log = useQuery({ queryKey: ['staff-audit'], queryFn: () => api.get<AuditRow[]>('/api/staff/audit?limit=200') });
  return (
    <>
      <PageHeader title="Staff audit log" description="Every sign-in and change made in the admin and ops consoles, newest first." />
      {log.isLoading ? (
        <Loading />
      ) : log.isError ? (
        <ErrorState error={log.error} what="the audit log" onRetry={() => log.refetch()} />
      ) : (
        <Table head={['When', 'Who', 'Console', 'Action', 'Target', 'IP']}>
          {log.data!.map((r) => (
            <tr key={r._id}>
              <Td className="whitespace-nowrap text-slate-500">{formatDate(r.createdAt)}</Td>
              <Td>{r.staffEmail || '—'}</Td>
              <Td><Pill tone={r.console === 'admin' ? 'indigo' : 'green'}>{r.console}</Pill></Td>
              <Td className="font-mono text-xs">{r.action}</Td>
              <Td className="text-slate-500">{r.targetType ? `${r.targetType} ${r.targetId || ''}` : '—'}</Td>
              <Td className="text-slate-500">{r.ip || '—'}</Td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
