import { T } from '@/components/i18n/t';
import * as React from 'react';

/** Client-facing branding returned by the public API (white-label on Business/Enterprise). */
export interface PublicBranding {
  name: string;
  logoUrl: string | null;
  primaryColor: string | null;
  showPoweredBy: boolean;
}

export function brandAccent(branding?: PublicBranding | null, fallback?: string | null): string {
  const color = branding?.primaryColor || fallback || '';
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#4F46E5';
}

/** Header for pages clients see: the agency's logo and name, never Voxera's unless unbranded. */
export function BrandedHeader({ branding, fallbackName }: { branding?: PublicBranding | null; fallbackName?: string }) {
  const name = branding?.name || fallbackName || 'Voxera';
  const logo = branding?.logoUrl && /^https?:\/\//.test(branding.logoUrl) ? branding.logoUrl : null;
  return (
    <div className="flex items-center gap-2.5">
      {logo ? (
        <img src={logo} alt="" className="h-8 w-8 rounded-lg object-cover" />
      ) : (
        <span
          aria-hidden
          className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-white"
          style={{ backgroundColor: brandAccent(branding) }}
        >
          {name.charAt(0).toUpperCase()}
        </span>
      )}
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{name}</p>
    </div>
  );
}

export function PoweredBy({ branding }: { branding?: PublicBranding | null }) {
  if (branding && !branding.showPoweredBy) return null;
  return (
    <p className="mt-10 text-center text-[11px] text-slate-400">
      <T k="ui.publicBranding.poweredBy" />{' '}
      <a href="/" className="underline">
        {'Voxera'}
      </a>
    </p>
  );
}
