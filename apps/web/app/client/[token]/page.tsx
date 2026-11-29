'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@voxera/ui';
import { BrandedHeader, PoweredBy, brandAccent, type PublicBranding } from '@/components/public/branding';
import { fmt } from '../../../lib/i18n/format';

interface ClientView {
  organizationName: string;
  branding?: PublicBranding;
  organizationLogo?: string | null;
  workspaceName: string;
  workspaceColor?: string | null;
  scheduled: Array<{ id: string; provider: string; text: string; scheduledAt?: string }>;
  approvals: Array<{ id: string; title: string; status: string; contentVersion: number }>;
}

function brandColor(value?: string | null) {
  return value && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value) ? value : undefined;
}

export default function ClientViewPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const [view, setView] = React.useState<ClientView | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  const load = React.useCallback(() => {
    if (!token) return;
    fetch(`${base}/api/v1/public/client/${encodeURIComponent(token)}`)
      .then(async (response) => {
        const json = await response.json();
        if (!response.ok) throw new Error(json.error?.message || json.message || 'This link is not valid');
        setView(json.data);
      })
      .catch((err: Error) => setError(err.message));
  }, [base, token]);

  React.useEffect(() => {
    load();
  }, [load]);

  const decide = async (requestId: string, action: 'approved' | 'changes_requested') => {
    setError(null);
    const response = await fetch(
      `${base}/api/v1/public/client/${encodeURIComponent(token)}/approvals/${encodeURIComponent(requestId)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      }
    );
    const json = await response.json();
    if (!response.ok) {
      setError(json.error?.message || json.message || 'The decision could not be saved');
      return;
    }
    load();
  };

  const accent = view?.branding?.primaryColor ? brandAccent(view.branding) : brandColor(view?.workspaceColor);
  const logo = view?.organizationLogo && /^https?:\/\//.test(view.organizationLogo) ? view.organizationLogo : null;

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-6 py-16">
      {logo ? <img src={logo} alt="" className="mb-4 h-10 w-10 rounded-xl object-cover" /> : null}
      <BrandedHeader
        branding={view?.branding ?? (view ? { name: view.organizationName, logoUrl: logo, primaryColor: null, showPoweredBy: true } : null)}
        fallbackName={view?.organizationName}
      />
      <h1 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white" style={accent ? { color: accent } : undefined}>
        {view?.workspaceName || 'Client view'}
      </h1>
      {error ? <p className="mt-4 text-sm text-rose-600">{error}</p> : null}
      {view ? (
        <div className="mt-8 space-y-8">
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white"><T k="ui.clientToken.scheduled" /></h2>
            {view.scheduled.length === 0 ? <p className="text-sm text-slate-500"><T k="ui.clientToken.nothingIsScheduled" /></p> : null}
            {view.scheduled.map((item) => (
              <article key={item.id} className="rounded-2xl border border-slate-200 p-4 text-sm dark:border-slate-800">
                <p className="font-medium capitalize">{item.provider}</p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{item.text || 'Post'}</p>
                <p className="mt-2 text-xs text-slate-500">
                  {item.scheduledAt ? fmt.dateTime(item.scheduledAt) : 'Scheduled'}
                </p>
              </article>
            ))}
          </section>
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white"><T k="ui.clientToken.pendingApprovals" /></h2>
            {view.approvals.length === 0 ? <p className="text-sm text-slate-500"><T k="ui.clientToken.nothingIsWaiting" /></p> : null}
            {view.approvals.map((item) => (
              <article key={item.id} className="rounded-2xl border border-slate-200 p-4 text-sm dark:border-slate-800">
                <p className="font-medium"><T k={item.title} /></p>
                <p className="mt-1 text-xs text-slate-500"><T k="ui.approveToken.version" />{' '}{item.contentVersion}</p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" style={accent ? { backgroundColor: accent } : undefined} onClick={() => decide(item.id, 'approved')}>
                    <T k="ui.reddit.approve" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    style={accent ? { borderColor: accent, color: accent } : undefined}
                    onClick={() => decide(item.id, 'changes_requested')}
                  >
                    <T k="ui.approveToken.requestChanges" />
                  </Button>
                </div>
              </article>
            ))}
          </section>
          <a
            className="inline-flex text-sm font-semibold text-indigo-600"
            style={accent ? { color: accent } : undefined}
            href={`${base}/api/v1/public/client/${encodeURIComponent(token)}/report`}
          >
            <T k="ui.approveToken.downloadBrandedReport" />
          </a>
        </div>
      ) : !error ? (
        <p className="mt-6 text-sm text-slate-500"><T k="ui.clientToken.loadingTheWorkspace" /></p>
      ) : null}
      <PoweredBy branding={view?.branding} />
    </main>
  );
}
