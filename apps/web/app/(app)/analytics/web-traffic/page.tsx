'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Input, Spinner } from '@voxera/ui';
import { ga4Api } from '@/lib/api/ga4';
import { useTenantStore } from '@/lib/tenant/tenant-store';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { confirmAction, notify } from '@/lib/feedback/notify';

const RANGES = ['7d', '30d', '90d'] as const;
const number = (value: number) => value.toLocaleString();

function ConnectForm({ onConnected }: { onConnected: () => void }) {
  const [propertyId, setPropertyId] = React.useState('');
  const [json, setJson] = React.useState('');
  const connect = useMutation({
    mutationFn: () => ga4Api.connect(propertyId.trim(), json.trim()),
    onSuccess: () => {
      notify.success('Google Analytics connected.');
      onConnected();
    },
  });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-3 rounded-2xl border border-line bg-card p-6 text-sm text-ink/80">
        <h2 className="text-base font-semibold text-ink">Connect Google Analytics 4</h2>
        <p>See which posts and campaigns bring visitors, sign-ups and sales to your website. Read-only access.</p>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>In Google Cloud, create a service account and download its JSON key.</li>
          <li>Enable the &quot;Google Analytics Data API&quot; for that project.</li>
          <li>In GA4 Admin → Property access management, add the service account&apos;s email as a <b>Viewer</b>.</li>
          <li>Copy the numeric Property ID from GA4 Admin → Property details.</li>
        </ol>
        <p className="text-xs text-ink/60">
          Posts made with Voxera are tagged <code>utm_source=voxera</code> and <code>utm_medium=social</code>, so they show up
          here automatically.
        </p>
      </div>
      <form
        className="space-y-4 rounded-2xl border border-line bg-card p-6"
        onSubmit={(event) => {
          event.preventDefault();
          connect.mutate();
        }}
      >
        <Input label="GA4 property ID" value={propertyId} onChange={(e) => setPropertyId(e.target.value)} placeholder="123456789" inputMode="numeric" />
        <label className="block text-sm font-medium text-ink">
          Service account JSON key
          <textarea
            value={json}
            onChange={(e) => setJson(e.target.value)}
            rows={7}
            spellCheck={false}
            placeholder='{"type": "service_account", ...}'
            className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3 py-2 font-mono text-xs text-ink"
          />
          <span className="mt-1 block text-xs text-ink/50">Stored encrypted. Used only to read reports.</span>
        </label>
        {connect.isError ? <p className="text-sm text-rose-600">{(connect.error as Error).message}</p> : null}
        <div className="flex justify-end">
          <Button type="submit" size="sm" isLoading={connect.isPending} disabled={!propertyId.trim() || !json.trim()}>
            Verify & connect
          </Button>
        </div>
      </form>
    </div>
  );
}

export default function WebTrafficPage() {
  const orgId = useTenantStore((state) => state.activeOrganization?._id || '');
  const wsId = useTenantStore((state) => state.activeWorkspace?._id || '');
  const queryClient = useQueryClient();
  const [range, setRange] = React.useState<(typeof RANGES)[number]>('30d');

  const status = useQuery({ queryKey: ['ga4', 'status', orgId, wsId], queryFn: ga4Api.status, enabled: Boolean(orgId) });
  const connection = status.data && status.data.connected ? status.data : null;
  const connected = Boolean(connection);
  const traffic = useQuery({
    queryKey: ['ga4', 'traffic', orgId, wsId, range],
    queryFn: () => ga4Api.traffic(range),
    enabled: connected,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['ga4'] });

  if (status.isLoading) return <div className="flex h-60 items-center justify-center"><Spinner /></div>;
  if (status.isError) return <QueryErrorState error={status.error} what="your Google Analytics connection" onRetry={() => status.refetch()} />;
  if (!connected) return <ConnectForm onConnected={refresh} />;

  const data = traffic.data;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink/60">
          GA4 property <b className="text-ink">{connection?.propertyId}</b> · social traffic only
        </p>
        <div className="flex items-center gap-2">
          {RANGES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setRange(item)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${range === item ? 'bg-indigo-600 text-white' : 'text-ink/60 hover:bg-canvas'}`}
            >
              Last {item.replace('d', ' days')}
            </button>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              if (!(await confirmAction({ message: 'Disconnect Google Analytics? Reports here will stop until you reconnect.', destructive: true }))) return;
              await ga4Api.disconnect();
              refresh();
            }}
          >
            Disconnect
          </Button>
        </div>
      </div>

      {traffic.isError ? (
        <QueryErrorState error={traffic.error} what="website traffic from Google Analytics" onRetry={() => traffic.refetch()} />
      ) : traffic.isLoading || !data ? (
        <div className="flex h-40 items-center justify-center"><Spinner /></div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              ['Sessions from social', number(data.totals.sessions)],
              ['Engaged sessions', number(data.totals.engagedSessions)],
              ['Conversions (key events)', number(data.totals.conversions)],
              ['Revenue', number(data.totals.revenue)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-line bg-card p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink/50">{label}</p>
                <p className="mt-1 text-2xl font-semibold text-ink">{value}</p>
              </div>
            ))}
          </div>
          {data.rows.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink/60">
              No visits from social in this period yet. Links in posts published with Voxera are tagged automatically.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-line bg-card">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wider text-ink/50">
                  <tr>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Medium</th>
                    <th className="px-4 py-3">Campaign</th>
                    <th className="px-4 py-3 text-right">Sessions</th>
                    <th className="px-4 py-3 text-right">Engaged</th>
                    <th className="px-4 py-3 text-right">Conversions</th>
                    <th className="px-4 py-3 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row) => (
                    <tr key={`${row.source}|${row.medium}|${row.campaign}`} className="border-t border-line text-ink">
                      <td className="px-4 py-2.5">{row.source}</td>
                      <td className="px-4 py-2.5 text-ink/70">{row.medium}</td>
                      <td className="px-4 py-2.5 text-ink/70">{row.campaign || '—'}</td>
                      <td className="px-4 py-2.5 text-right">{number(row.sessions)}</td>
                      <td className="px-4 py-2.5 text-right">{number(row.engagedSessions)}</td>
                      <td className="px-4 py-2.5 text-right">{number(row.conversions)}</td>
                      <td className="px-4 py-2.5 text-right">{number(row.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
