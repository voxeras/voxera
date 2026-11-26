import * as React from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { api, Button, ErrorState, Input, Loading, PageHeader, Pill, Select, Table, Td, formatDate, qs } from '@voxera/console-ui';
import { STATUS_TONE } from '../types';

interface CustomerRow { id: string; name: string; slug: string; plan: string; status: string; ownerEmail: string | null; members: number; socialAccounts: number; createdAt: string }

export function CustomersPage() {
  const [params, setParams] = useSearchParams();
  const page = Number(params.get('page') || 1);
  const filters = { q: params.get('q') || '', plan: params.get('plan') || '', status: params.get('status') || '' };
  const [search, setSearch] = React.useState(filters.q);
  const set = (patch: Record<string, string>) => setParams(Object.fromEntries(Object.entries({ ...filters, page: '1', ...patch }).filter(([, v]) => v && v !== '1' ? true : false)));

  const list = useQuery({
    queryKey: ['customers', filters, page],
    queryFn: () => api.getPage<CustomerRow>(`/api/customers${qs({ ...filters, page })}`),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader title="Customers" description="Every organization on Voxera. Search by name, slug, billing or owner email." />
      <form
        className="mb-4 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          set({ q: search.trim() });
        }}
      >
        <Input className="max-w-xs" placeholder="Search customers" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select value={filters.plan} onChange={(e) => set({ plan: e.target.value })}>
          <option value="">All plans</option>
          {['free', 'pro', 'business', 'enterprise'].map((p) => <option key={p} value={p}>{p}</option>)}
        </Select>
        <Select value={filters.status} onChange={(e) => set({ status: e.target.value })}>
          <option value="">Any status</option>
          {['trialing', 'active', 'past_due', 'canceled'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
        </Select>
        <Button type="submit">Search</Button>
      </form>
      {list.isLoading ? (
        <Loading />
      ) : list.isError ? (
        <ErrorState error={list.error} what="customers" onRetry={() => list.refetch()} />
      ) : (
        <>
          <Table head={['Customer', 'Owner', 'Plan', 'Status', 'Members', 'Accounts', 'Joined']} empty="No customers match these filters.">
            {list.data!.data.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <Td>
                  <Link to={`/customers/${c.id}`} className="font-medium text-indigo-700 hover:underline">{c.name}</Link>
                  <p className="text-xs text-slate-400">{c.slug}</p>
                </Td>
                <Td className="text-slate-600">{c.ownerEmail || '—'}</Td>
                <Td className="capitalize">{c.plan}</Td>
                <Td><Pill tone={STATUS_TONE[c.status] || 'slate'}>{c.status.replace('_', ' ')}</Pill></Td>
                <Td>{c.members}</Td>
                <Td>{c.socialAccounts}</Td>
                <Td className="whitespace-nowrap text-slate-500">{formatDate(c.createdAt)}</Td>
              </tr>
            ))}
          </Table>
          <div className="mt-4 flex items-center justify-between text-sm text-slate-500">
            <span>{list.data!.meta.total} customers</span>
            <div className="flex items-center gap-2">
              <Button size="sm" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>Previous</Button>
              <span>Page {page} of {list.data!.meta.pages}</span>
              <Button size="sm" disabled={page >= list.data!.meta.pages} onClick={() => set({ page: String(page + 1) })}>Next</Button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
