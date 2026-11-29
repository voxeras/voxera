import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, Card, ErrorState, Loading, PageHeader, Pill, Stat, Table, Td, formatDate } from '@voxera/console-ui';

export interface VendorRow {
  id: string;
  name: string;
  category: string;
  paid: boolean;
  integrated: boolean;
  available: boolean;
  status: 'on' | 'off' | 'scheduled' | 'failing' | 'not_integrated' | 'contract';
  enabled: boolean;
  spendMonthUsd: number;
  forecastMonthUsd: number;
  monthlyBudgetUsd: number | null;
  successRate: number | null;
  score: number | null;
  staffRating: number | null;
  nextBill: { id: string; amount: number; currency: string; dueDate: string; overdue: boolean; status: string } | null;
  pendingApproval: { action: string; requestedByEmail: string } | null;
}

interface AttentionItem {
  kind: string;
  vendorId: string;
  vendorName: string;
  text: string;
  severity: 'red' | 'amber';
}

export const STATUS: Record<VendorRow['status'], { label: string; tone: 'green' | 'amber' | 'red' | 'slate' | 'indigo' }> = {
  on: { label: 'On', tone: 'green' },
  off: { label: 'Off', tone: 'slate' },
  scheduled: { label: 'Scheduled', tone: 'indigo' },
  failing: { label: 'Failing', tone: 'red' },
  not_integrated: { label: 'Not built yet', tone: 'slate' },
  contract: { label: 'Contract only', tone: 'slate' },
};

export const CATEGORY: Record<string, string> = {
  listening: 'Listening data',
  creator_data: 'Influencer data',
  social_api: 'Network API',
  reviews: 'Review sites',
  push: 'Push notifications',
  translation: 'Translation',
  compliance: 'Compliance',
  security: 'Security testing',
};

export const usd = (n: number | null | undefined) => (n == null ? '—' : `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

export function scoreTone(score: number | null): 'green' | 'amber' | 'red' | 'slate' {
  if (score == null) return 'slate';
  return score >= 70 ? 'green' : score >= 50 ? 'amber' : 'red';
}

export function VendorsPage() {
  const vendors = useQuery({ queryKey: ['vendors'], queryFn: () => api.get<VendorRow[]>('/api/vendors'), refetchInterval: 30_000 });
  const attention = useQuery({ queryKey: ['vendors', 'attention'], queryFn: () => api.get<AttentionItem[]>('/api/vendors/attention'), refetchInterval: 60_000 });

  if (vendors.isLoading) return <Loading />;
  if (vendors.isError) return <ErrorState error={vendors.error} what="vendors" onRetry={() => vendors.refetch()} />;
  const rows = vendors.data || [];
  const spend = rows.reduce((n, v) => n + v.spendMonthUsd, 0);
  const forecast = rows.reduce((n, v) => n + v.forecastMonthUsd, 0);
  const pendingBills = rows.filter((v) => v.nextBill).length;
  const overdue = rows.filter((v) => v.nextBill?.overdue).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Vendors" description="Switch vendors on or off, see what they cost, which bills are due, and whether each one is worth it." />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Spend this month (metered)" value={usd(spend)} />
        <Stat label="Forecast for the month" value={usd(forecast)} />
        <Stat label="Vendors with a bill to pay" value={pendingBills} tone={pendingBills ? 'amber' : undefined} />
        <Stat label="Overdue bills" value={overdue} tone={overdue ? 'red' : undefined} />
      </div>

      {attention.data?.length ? (
        <Card title="Needs attention">
          <ul className="space-y-2 text-sm">
            {attention.data.map((a, i) => (
              <li key={i} className="flex items-start gap-2">
                <Pill tone={a.severity}>{a.kind.replace('_', ' ')}</Pill>
                <span>
                  <Link to={`/vendors/${a.vendorId}`} className="font-semibold text-indigo-600 hover:underline">
                    {a.vendorName}
                  </Link>
                  : {a.text}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Table head={['Vendor', 'Job', 'Status', 'Spend this month', 'Budget', 'Success', 'Value score', 'Next bill']}>
        {rows.map((v) => (
          <tr key={v.id}>
            <Td className="font-medium">
              <Link to={`/vendors/${v.id}`} className="text-indigo-600 hover:underline">
                {v.name}
              </Link>
              {v.pendingApproval ? <span className="ml-2"><Pill tone="amber">Awaiting approval</Pill></span> : null}
            </Td>
            <Td className="text-slate-500">{CATEGORY[v.category] || v.category}</Td>
            <Td>
              <Pill tone={STATUS[v.status].tone}>{STATUS[v.status].label}</Pill>
            </Td>
            <Td className="tabular-nums">
              {usd(v.spendMonthUsd)}
              {v.forecastMonthUsd > v.spendMonthUsd ? <span className="block text-xs text-slate-400">→ {usd(v.forecastMonthUsd)} forecast</span> : null}
            </Td>
            <Td className="tabular-nums">
              {v.monthlyBudgetUsd == null ? '—' : usd(v.monthlyBudgetUsd)}
              {v.monthlyBudgetUsd ? (
                <span className={`block text-xs ${v.spendMonthUsd >= v.monthlyBudgetUsd ? 'text-red-600' : 'text-slate-400'}`}>{Math.round((v.spendMonthUsd / v.monthlyBudgetUsd) * 100)}% used</span>
              ) : null}
            </Td>
            <Td className="tabular-nums">{v.successRate == null ? '—' : `${v.successRate}%`}</Td>
            <Td>{v.score == null ? <span className="text-slate-400">—</span> : <Pill tone={scoreTone(v.score)}>{v.score}</Pill>}</Td>
            <Td>
              {v.nextBill ? (
                <span className={v.nextBill.overdue ? 'font-semibold text-red-600' : ''}>
                  {v.nextBill.currency} {v.nextBill.amount.toLocaleString('en-US')} · {v.nextBill.overdue ? 'overdue since' : 'due'} {formatDate(v.nextBill.dueDate)}
                </span>
              ) : (
                <span className="text-slate-400">—</span>
              )}
            </Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
