import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { api, notify, Button, ErrorState, Loading, PageHeader, Select, Table, Td, errorMessage, formatDate, qs } from '@voxera/console-ui';

interface FailedJob { id: string; queue: string; name: string; failedReason?: string; stackTrace: string[]; attemptsMade: number; data: Record<string, unknown>; timestamp: number; failedAt?: number }
interface QueueStats { name: string; failed: number }

export function FailedJobsPage() {
  const [params, setParams] = useSearchParams();
  const queue = params.get('queue') || '';
  const [open, setOpen] = React.useState<string | null>(null);
  const client = useQueryClient();

  const queues = useQuery({ queryKey: ['queues'], queryFn: () => api.get<QueueStats[]>('/api/queues') });
  const jobs = useQuery({ queryKey: ['failed', queue], queryFn: () => api.get<FailedJob[]>(`/api/queues/failed${qs({ queue, limit: 100 })}`) });

  const refresh = () => {
    client.invalidateQueries({ queryKey: ['failed'] });
    client.invalidateQueries({ queryKey: ['queues'] });
  };
  const retry = useMutation({ mutationFn: (j: FailedJob) => api.post(`/api/queues/${j.queue}/jobs/${j.id}/retry`), onSuccess: refresh, onError: (e) => notify.error(errorMessage(e)) });
  const discard = useMutation({ mutationFn: (j: FailedJob) => api.delete(`/api/queues/${j.queue}/jobs/${j.id}`), onSuccess: refresh, onError: (e) => notify.error(errorMessage(e)) });
  const retryAll = useMutation({
    mutationFn: () => api.post<{ retried: number }>(`/api/queues/${queue}/retry-failed`, { max: 100 }),
    onSuccess: (r) => {
      notify.success(`Queued ${r.retried} jobs for retry.`);
      refresh();
    },
    onError: (e) => notify.error(errorMessage(e)),
  });

  return (
    <>
      <PageHeader
        title="Failed jobs"
        description="Jobs that ran out of retries. Data is redacted; secrets never reach this screen."
        actions={
          <>
            <Select value={queue} onChange={(e) => setParams(e.target.value ? { queue: e.target.value } : {})}>
              <option value="">All queues</option>
              {(queues.data || []).map((q) => (
                <option key={q.name} value={q.name}>
                  {q.name} ({q.failed})
                </option>
              ))}
            </Select>
            {queue && (
              <Button tone="primary" disabled={retryAll.isPending} onClick={() => window.confirm(`Retry up to 100 failed jobs in '${queue}'?`) && retryAll.mutate()}>
                Retry all in queue
              </Button>
            )}
          </>
        }
      />
      {jobs.isLoading ? (
        <Loading />
      ) : jobs.isError ? (
        <ErrorState error={jobs.error} what="failed jobs" onRetry={() => jobs.refetch()} />
      ) : (
        <Table head={['Failed', 'Queue', 'Job', 'Reason', 'Attempts', '']} empty="No failed jobs. Everything that ran, succeeded.">
          {jobs.data!.map((j) => {
            const key = `${j.queue}/${j.id}`;
            return (
              <React.Fragment key={key}>
                <tr>
                  <Td className="whitespace-nowrap text-slate-500">{formatDate(j.failedAt || j.timestamp)}</Td>
                  <Td className="font-mono text-xs">{j.queue}</Td>
                  <Td>
                    {j.name} <span className="text-slate-400">#{j.id}</span>
                  </Td>
                  <Td className="max-w-md text-red-700">{j.failedReason || '—'}</Td>
                  <Td>{j.attemptsMade}</Td>
                  <Td className="whitespace-nowrap">
                    <div className="flex gap-1.5">
                      <Button size="sm" onClick={() => setOpen(open === key ? null : key)}>{open === key ? 'Hide' : 'Details'}</Button>
                      <Button size="sm" tone="primary" disabled={retry.isPending} onClick={() => retry.mutate(j)}>Retry</Button>
                      <Button size="sm" tone="danger" disabled={discard.isPending} onClick={() => window.confirm('Discard this job? It will not run again.') && discard.mutate(j)}>
                        Discard
                      </Button>
                    </div>
                  </Td>
                </tr>
                {open === key && (
                  <tr>
                    <td colSpan={6} className="bg-slate-50 px-4 py-4">
                      <p className="mb-1 text-xs font-semibold text-slate-500">Data</p>
                      <pre className="mb-3 max-h-60 overflow-auto rounded-lg bg-white p-3 text-xs">{JSON.stringify(j.data, null, 2)}</pre>
                      <p className="mb-1 text-xs font-semibold text-slate-500">Stack trace</p>
                      <pre className="max-h-60 overflow-auto rounded-lg bg-white p-3 text-xs">{j.stackTrace.join('\n') || '—'}</pre>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </Table>
      )}
    </>
  );
}
