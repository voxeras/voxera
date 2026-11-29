import { useQuery } from '@tanstack/react-query';
import { api, Card, ErrorState, Loading, PageHeader, Pill, Stat, Table, Td, formatDate } from '@voxera/console-ui';

interface Dep { name: string; status: 'up' | 'down'; latencyMs: number; detail?: string }
interface Overview {
  status: 'healthy' | 'degraded' | 'unhealthy';
  checkedAt: string;
  dependencies: Dep[];
  services: Dep[];
  console: { uptimeSeconds: number; nodeVersion: string; memoryRssMb: number };
}
interface QueueStats { name: string; waiting: number; active: number; failed: number; delayed: number; isPaused: boolean }

const STATUS_TONE = { healthy: 'green', degraded: 'amber', unhealthy: 'red' } as const;

function DepTable({ rows }: { rows: Dep[] }) {
  return (
    <Table head={['Name', 'Status', 'Latency', 'Detail']}>
      {rows.map((d) => (
        <tr key={d.name}>
          <Td className="font-medium">{d.name}</Td>
          <Td><Pill tone={d.status === 'up' ? 'green' : 'red'}>{d.status === 'up' ? 'Up' : 'Down'}</Pill></Td>
          <Td>{d.latencyMs} ms</Td>
          <Td className="text-slate-500">{d.detail || '—'}</Td>
        </tr>
      ))}
    </Table>
  );
}

export function OverviewPage() {
  const health = useQuery({ queryKey: ['health'], queryFn: () => api.get<Overview>('/api/health'), refetchInterval: 15_000 });
  const queues = useQuery({ queryKey: ['queues'], queryFn: () => api.get<QueueStats[]>('/api/queues'), refetchInterval: 15_000 });

  const totals = (queues.data || []).reduce(
    (acc, q) => ({ backlog: acc.backlog + q.waiting + q.delayed, active: acc.active + q.active, failed: acc.failed + q.failed, paused: acc.paused + (q.isPaused ? 1 : 0) }),
    { backlog: 0, active: 0, failed: 0, paused: 0 }
  );

  return (
    <>
      <PageHeader
        title="Platform health"
        description={health.data ? `Checked ${formatDate(health.data.checkedAt)} · refreshes every 15 seconds` : 'Shared stores and every Voxera service'}
        actions={health.data && <Pill tone={STATUS_TONE[health.data.status]}>{health.data.status}</Pill>}
      />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Jobs waiting" value={queues.data ? totals.backlog : '—'} />
        <Stat label="Jobs running" value={queues.data ? totals.active : '—'} />
        <Stat label="Failed jobs" value={queues.data ? totals.failed : '—'} tone={totals.failed ? 'red' : undefined} />
        <Stat label="Paused queues" value={queues.data ? totals.paused : '—'} tone={totals.paused ? 'amber' : undefined} />
      </div>
      {health.isLoading ? (
        <Loading />
      ) : health.isError ? (
        <ErrorState error={health.error} what="platform health" onRetry={() => health.refetch()} />
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          <Card title="Shared stores"><DepTable rows={health.data!.dependencies} /></Card>
          <Card title="Services"><DepTable rows={health.data!.services} /></Card>
        </div>
      )}
      {queues.isError && <div className="mt-6"><ErrorState error={queues.error} what="queue counts" onRetry={() => queues.refetch()} /></div>}
    </>
  );
}
