import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { api, Button, Card, ErrorState, Loading, PageHeader, Pill, Select, Table, Td, errorMessage, notify, qs } from '@voxera/console-ui';

interface Row {
  organizationId: string;
  organizationName: string | null;
  tier: string | null;
  tickets: number;
  firstResponse: { met: number; missed: number; pending: number; medianHours: number | null };
  resolution: { met: number; missed: number; pending: number; medianHours: number | null };
  compliancePercent: number | null;
  targetPercent: number | null;
  passed: boolean | null;
  breaches: Array<{ number: number; subject: string; priority: string; target: string }>;
}

function lastMonth() {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString().slice(0, 7);
}

/** The last 12 months, newest first, as YYYY-MM. */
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

const hours = (h: number | null) => (h === null ? '—' : h < 1 ? `${Math.round(h * 60)}m` : `${h}h`);

/** Monthly support SLA report per customer: what was promised, what was met, and every miss. */
export function SlaReportPage() {
  const [params, setParams] = useSearchParams();
  const month = params.get('month') || lastMonth();
  const tier = params.get('tier') || 'premium';
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    next.set(k, v);
    setParams(next);
  };
  const path = (format?: string) => `/api/tickets/sla-report${qs({ month, tier, format })}`;
  const q = useQuery({ queryKey: ['sla-report', month, tier], queryFn: () => api.get<{ month: string; rows: Row[] }>(path()) });
  const csv = useMutation({ mutationFn: () => api.download(path('csv'), `sla-report-${month}.csv`), onError: (e) => notify.error(errorMessage(e)) });

  return (
    <>
      <PageHeader
        title="Support SLA report"
        description="First-reply and resolution targets met per customer, for tickets opened in the month."
        actions={
          <>
            <Select value={month} onChange={(e) => set('month', e.target.value)}>
              {months().map((m) => <option key={m}>{m}</option>)}
            </Select>
            <Select value={tier} onChange={(e) => set('tier', e.target.value)}>
              <option value="premium">Enterprise (Premium)</option>
              <option value="priority">Business (Priority)</option>
              <option value="standard">Pro (Standard)</option>
              <option value="all">All customers</option>
            </Select>
            <Button onClick={() => csv.mutate()} disabled={csv.isPending}>Download CSV</Button>
            <Link to="/tickets" className="text-sm text-indigo-700 underline">Tickets</Link>
          </>
        }
      />
      {q.isLoading ? (
        <Loading />
      ) : q.isError ? (
        <ErrorState error={q.error} what="the SLA report" onRetry={() => q.refetch()} />
      ) : (
        <div className="space-y-6">
          <Table head={['Customer', 'Tier', 'Tickets', 'First reply met', 'Median first reply', 'Resolved in time', 'Median resolution', 'Compliance', '']} empty="No tickets from these customers in this month.">
            {q.data!.rows.map((r) => (
              <tr key={r.organizationId}>
                <Td className="font-medium"><Link className="text-indigo-700 underline" to={`/customers/${r.organizationId}`}>{r.organizationName || r.organizationId}</Link></Td>
                <Td>{r.tier || '—'}</Td>
                <Td>{r.tickets}</Td>
                <Td>{r.firstResponse.met} of {r.firstResponse.met + r.firstResponse.missed}{r.firstResponse.pending ? <span className="text-xs text-slate-400"> (+{r.firstResponse.pending} open)</span> : null}</Td>
                <Td>{hours(r.firstResponse.medianHours)}</Td>
                <Td>{r.resolution.met} of {r.resolution.met + r.resolution.missed}{r.resolution.pending ? <span className="text-xs text-slate-400"> (+{r.resolution.pending} open)</span> : null}</Td>
                <Td>{hours(r.resolution.medianHours)}</Td>
                <Td>{r.compliancePercent === null ? '—' : `${r.compliancePercent}%`}{r.targetPercent !== null ? <span className="text-xs text-slate-400"> / {r.targetPercent}%</span> : null}</Td>
                <Td>{r.passed === null ? <Pill>Not enough data</Pill> : r.passed ? <Pill tone="green">Met</Pill> : <Pill tone="red">Missed</Pill>}</Td>
              </tr>
            ))}
          </Table>
          {q.data!.rows.some((r) => r.breaches.length) ? (
            <Card title="Missed targets">
              <ul className="space-y-1 text-sm">
                {q.data!.rows.flatMap((r) =>
                  r.breaches.map((b) => (
                    <li key={`${r.organizationId}-${b.number}-${b.target}`}>
                      <span className="font-medium">{r.organizationName || r.organizationId}</span> · #{b.number} {b.subject} · {b.priority} · <span className="text-red-700">{b.target} late</span>
                    </li>
                  ))
                )}
              </ul>
            </Card>
          ) : null}
        </div>
      )}
    </>
  );
}
