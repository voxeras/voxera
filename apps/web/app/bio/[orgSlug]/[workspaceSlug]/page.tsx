'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useParams } from 'next/navigation';
import { PoweredBy, brandAccent, type PublicBranding } from '@/components/public/branding';

interface BioPage {
  workspaceName: string;
  branding?: PublicBranding;
  color?: string | null;
  bioText?: string;
  avatarUrl?: string;
  socials?: Array<{ label: string; url: string }>;
  links: Array<{ title: string; url: string; clicks?: number }>;
}

function brandColor(value?: string | null) {
  return value && /^#[0-9a-fA-F]{6}$/.test(value) ? value : undefined;
}

export default function PublicBioPage() {
  const params = useParams<{ orgSlug: string; workspaceSlug: string }>();
  const [page, setPage] = React.useState<BioPage | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    fetch(`${base}/api/v1/bio/${encodeURIComponent(params.orgSlug)}/${encodeURIComponent(params.workspaceSlug)}`)
      .then(async (response) => {
        if (!response.ok) throw new Error('This link page was not found.');
        const body = await response.json();
        setPage(body.data as BioPage);
      })
      .catch((err) => setError(err.message || 'This link page was not found.'));
  }, [params.orgSlug, params.workspaceSlug]);

  const accent = page?.branding?.primaryColor ? brandAccent(page.branding) : brandColor(page?.color);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-16">
      {error ? <p className="text-sm text-slate-500">{error}</p> : null}
      {page ? (
        <>
          {page.avatarUrl ? (
            <img src={page.avatarUrl} alt="" className="h-20 w-20 rounded-full object-cover" />
          ) : null}
          <h1 className="text-2xl font-semibold tracking-tight" style={{ color: accent }}>
            {page.workspaceName}
          </h1>
          {page.bioText ? <p className="text-sm text-slate-500">{page.bioText}</p> : null}
          {page.socials && page.socials.length > 0 ? (
            <p className="flex flex-wrap gap-3 text-sm">
              {page.socials.map((social) => (
                <a key={social.url} href={social.url} className="underline">
                  <T k={social.label} />
                </a>
              ))}
            </p>
          ) : null}
          {page.links.length === 0 ? <p className="text-sm text-slate-500"><T k="ui.bioOrgSlugWorkspaceSlug.noLinksYet" /></p> : null}
          <ul className="space-y-3">
            {page.links.map((link) => (
              <li key={link.url}>
                <a
                  href={link.url}
                  className="block rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-900 dark:border-slate-800 dark:text-white"
                  style={accent ? { borderColor: accent } : undefined}
                >
                  <T k={link.title} />
                  {typeof link.clicks === 'number' ? (
                    <span className="ml-2 text-xs font-normal text-slate-400">{link.clicks} clicks</span>
                  ) : null}
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <PoweredBy branding={page?.branding} />
    </main>
  );
}
