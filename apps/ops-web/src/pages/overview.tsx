import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, Card, ErrorState, Loading, PageHeader, Stat, useAuth } from '@voxera/console-ui';
import type { Overview } from '../types';

function Breakdown({ rows }: { rows: Record<string, number> }) {
  const total = Object.values(rows).reduce((a, b) => a + b, 0) || 1;
  return (
    <ul className="space-y-2.5">
      {Object.entries(rows)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => (
          <li key={k}>
            <div className="flex justify-between text-sm"><span className="capitalize">{k.replace('_', ' ')}</span><span className="font-semibold">{v}</span></div>
            <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-emerald-500" style={{ width: `${(v / total) * 100}%` }} /></div>
          </li>
        ))}
      {Object.keys(rows).length === 0 && <li className="text-sm text-slate-500">No data yet.</li>}
    </ul>
  );
}

export function OverviewPage() {
  const { staff, can } = useAuth();
  const q = useQuery({ queryKey: ['overview'], queryFn: () => api.get<Overview>('/api/overview') });
  if (q.isLoading) return <Loading />;
  if (q.isError) return <ErrorState error={q.error} what="the overview" onRetry={() => q.refetch()} />;
  const o = q.data!;
  const pipeline = Object.entries(o.leads.byStage).filter(([s]) => !['won', 'lost'].includes(s));
  return (
    <>
      <PageHeader title={`Hello, ${staff?.name.split(' ')[0]}`} description="Customers, support and sales at a glance." />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Customers" value={o.customers.total} />
        <Stat label="New in 30 days" value={o.customers.newLast30Days} />
        <Stat label="Open tickets" value={o.tickets.byStatus.open || 0} tone={o.tickets.byStatus.open ? 'red' : undefined} />
        <Stat label="Assigned to me" value={<Link className="underline" to="/tickets?mine=true">{o.tickets.assignedToMe}</Link>} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Customers by plan"><Breakdown rows={o.customers.byPlan} /></Card>
        <Card title="Subscription status"><Breakdown rows={o.customers.byStatus} /></Card>
        {can('sales') && (
          <Card title="Open pipeline">
            <Breakdown rows={Object.fromEntries(pipeline.map(([s, v]) => [s, v.count]))} />
            <p className="mt-4 text-xs text-slate-500">
              Monthly value in pipeline: <span className="font-semibold text-ink">${pipeline.reduce((n, [, v]) => n + v.valueMonthly, 0).toLocaleString()}</span>
            </p>
          </Card>
        )}
      </div>
    </>
  );
}
