import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, notify, Button, ErrorState, Loading, PageHeader, Pill, Table, Td, errorMessage } from '@voxera/console-ui';

interface QueueStats { name: string; waiting: number; active: number; completed: number; failed: number; delayed: number; isPaused: boolean }
interface StuckJob { jobId: string; queue: string; name: string; durationSeconds: number }

export function QueuesPage() {
  const client = useQueryClient();
  const queues = useQuery({ queryKey: ['queues'], queryFn: () => api.get<QueueStats[]>('/api/queues'), refetchInterval: 10_000 });
  const stuck = useQuery({ queryKey: ['queues', 'stuck'], queryFn: () => api.get<StuckJob[]>('/api/queues/stuck'), refetchInterval: 30_000 });

  const toggle = useMutation({
    mutationFn: (q: QueueStats) => api.post(`/api/queues/${q.name}/${q.isPaused ? 'resume' : 'pause'}`),
    onSuccess: () => client.invalidateQueries({ queryKey: ['queues'] }),
    onError: (err) => notify.error(errorMessage(err)),
  });

  return (
    <>
      <PageHeader title="Queues" description="Background job queues in the shared Redis. Refreshes every 10 seconds." />
      {queues.isLoading ? (
        <Loading />
      ) : queues.isError ? (
        <ErrorState error={queues.error} what="queues" onRetry={() => queues.refetch()} />
      ) : (
        <Table head={['Queue', 'Waiting', 'Running', 'Delayed', 'Failed', 'Completed', 'State', '']}>
          {queues.data!.map((q) => (
            <tr key={q.name}>
              <Td className="font-mono text-xs">{q.name}</Td>
              <Td>{q.waiting}</Td>
              <Td>{q.active}</Td>
              <Td>{q.delayed}</Td>
              <Td>{q.failed ? <Link className="font-semibold text-red-600 underline" to={`/failed-jobs?queue=${q.name}`}>{q.failed}</Link> : 0}</Td>
              <Td className="text-slate-500">{q.completed}</Td>
              <Td>{q.isPaused ? <Pill tone="amber">Paused</Pill> : <Pill tone="green">Running</Pill>}</Td>
              <Td>
                <Button
                  size="sm"
                  disabled={toggle.isPending}
                  onClick={() => {
                    if (q.isPaused || window.confirm(`Pause '${q.name}'? No new jobs in it will run until you resume it.`)) toggle.mutate(q);
                  }}
                >
                  {q.isPaused ? 'Resume' : 'Pause'}
                </Button>
              </Td>
            </tr>
          ))}
        </Table>
      )}

      <h2 className="mb-3 mt-10 text-sm font-semibold">Jobs running for more than 5 minutes</h2>
      {stuck.isError ? (
        <ErrorState error={stuck.error} what="long-running jobs" onRetry={() => stuck.refetch()} />
      ) : (
        <Table head={['Queue', 'Job', 'Running for']} empty="No long-running jobs.">
          {(stuck.data || []).map((j) => (
            <tr key={`${j.queue}/${j.jobId}`}>
              <Td className="font-mono text-xs">{j.queue}</Td>
              <Td>{j.name} <span className="text-slate-400">#{j.jobId}</span></Td>
              <Td>{Math.round(j.durationSeconds / 60)} min</Td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
