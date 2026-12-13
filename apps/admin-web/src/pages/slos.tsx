import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { api, Button, Card, ErrorState, Loading, PageHeader, Pill, Select, Table, Td, errorMessage, formatDate, notify, qs } from '@voxera/console-ui';

interface SloResult {
  id: string;
  name: string;
  measure: string;
  target: number;
  unit: '%' | 'ms';
  direction: 'min' | 'max';
  value: number | null;
  status: 'met' | 'missed' | 'no_data';
  sample: number;
  budgetUsedPct: number | null;
  note?: string;
}

interface Report {
  month: string;
  partial: boolean;
  computedAt: string;
  results: SloResult[];
}

interface Saved {
  month: string;
  metCount: number;
  missedCount: number;
  computedAt: string;
}

/** This month and the 11 before it, newest first, as YYYY-MM. */
function months() {
  const out: string[] = [];
  const d = new Date();
  d.setUTCDate(1);
  for (let i = 0; i < 12; i++) {
    out.push(d.toISOString().slice(0, 7));
    d.setUTCMonth(d.getUTCMonth() - 1);
  }
  return out;
}

const STATUS = { met: ['green', 'Met'], missed: ['red', 'Missed'], no_data: ['slate', 'No data'] } as const;

function value(r: SloResult) {
  if (r.value === null) return '—';
  if (r.unit === 'ms') return r.value >= 10_000 ? `${(r.value / 1000).toFixed(1)} s` : `${r.value} ms`;
  return `${r.value}%`;
}

function target(r: SloResult) {
  if (r.unit === 'ms') return r.target >= 10_000 ? `≤ ${r.target / 1000} s` : `≤ ${r.target} ms`;
  return `≥ ${r.target}%`;
}

/** Service level objectives for a month, from monitor checks, publish attempts, inbox messages and job metrics. */
export function SlosPage() {
  const [params, setParams] = useSearchParams();
  const all = months();
  const month = params.get('month') || all[0]!;
  const client = useQueryClient();
  const q = useQuery({ queryKey: ['slo', month], queryFn: () => api.get<Report>(`/api/slo/report${qs({ month })}`) });
  const saved = useQuery({ queryKey: ['slo-saved'], queryFn: () => api.get<Saved[]>('/api/slo/saved') });
  const csv = useMutation({ mutationFn: () => api.download(`/api/slo/report.csv${qs({ month })}`, `slo-report-${month}.csv`), onError: (e) => notify.error(errorMessage(e)) });
  const save = useMutation({
    mutationFn: () => api.post(`/api/slo/saved/${month}`, {}),
    onSuccess: () => {
      notify.success(`Saved the ${month} report.`);
      client.invalidateQueries({ queryKey: ['slo-saved'] });
    },
    onError: (e) => notify.error(errorMessage(e)),
  });
  const finished = month < all[0]!;

  return (
    <>
      <PageHeader
        title="Service level objectives"
        description="How each SLO in docs/compliance/slos.md is doing. Last month's report is saved and posted to Slack on the 1st."
        actions={
          <>
            <Select value={month} onChange={(e) => setParams({ month: e.target.value })}>
              {all.map((m, i) => <option key={m} value={m}>{i === 0 ? `${m} (so far)` : m}</option>)}
            </Select>
            <Button onClick={() => csv.mutate()} disabled={csv.isPending}>Download CSV</Button>
            {finished ? <Button onClick={() => save.mutate()} disabled={save.isPending}>Save report</Button> : null}
          </>
        }
      />
      {q.isLoading ? (
        <Loading />
      ) : q.isError ? (
        <ErrorState error={q.error} what="the SLO report" onRetry={() => q.refetch()} />
      ) : (
        <div className="space-y-6">
          {q.data!.partial ? <p className="text-sm text-slate-500">Month to date, as of {formatDate(q.data!.computedAt)}.</p> : null}
          <Table head={['Objective', 'Target', 'Actual', 'Status', 'Error budget used', 'Based on']} empty="No objectives.">
            {q.data!.results.map((r) => (
              <tr key={r.id}>
                <Td>
                  <p className="font-medium">{r.name}</p>
                  <p className="text-xs text-slate-500">{r.measure}</p>
                  {r.note ? <p className="text-xs text-amber-700">{r.note}</p> : null}
                </Td>
                <Td>{target(r)}</Td>
                <Td className="font-medium">{value(r)}</Td>
                <Td><Pill tone={STATUS[r.status][0]}>{STATUS[r.status][1]}</Pill></Td>
                <Td>{r.budgetUsedPct === null ? '—' : `${r.budgetUsedPct}%`}</Td>
                <Td>{r.sample.toLocaleString()}</Td>
              </tr>
            ))}
          </Table>
          <Card title="Saved monthly reports">
            {saved.isLoading ? (
              <Loading />
            ) : saved.isError ? (
              <ErrorState error={saved.error} what="saved reports" onRetry={() => saved.refetch()} />
            ) : saved.data!.length === 0 ? (
              <p className="text-sm text-slate-500">None yet. The first one is saved on the 1st of next month.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {saved.data!.map((s) => (
                  <li key={s.month}>
                    <button className="text-indigo-700 underline" onClick={() => setParams({ month: s.month })}>{s.month}</button>{' '}
                    · {s.metCount} met, {s.missedCount} missed · saved {formatDate(s.computedAt)}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
