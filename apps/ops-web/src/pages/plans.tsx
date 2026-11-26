import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, Card, ErrorState, Loading, PageHeader, Select } from '@voxera/console-ui';

interface Plan {
  slug: string;
  name: string;
  priceMonthly: number;
  priceYearly: number;
  features: string[];
  limits: Record<string, number>;
  gatedFeatures: Array<{ key: string; label: string }>;
  local: { formattedMonthly: string; formattedYearly: string } | null;
}
interface Catalogue { plans: Plan[]; market: { country: string; currency: string; symbol: string; discountPercentage: number; gateway: string } }

const MARKETS = [['IN', 'India'], ['US', 'United States'], ['GB', 'United Kingdom'], ['BR', 'Brazil'], ['ID', 'Indonesia'], ['NG', 'Nigeria']] as const;

export function PlansPage() {
  const [country, setCountry] = React.useState('IN');
  const q = useQuery({ queryKey: ['plans', country], queryFn: () => api.get<Catalogue>(`/api/config/plans?country=${country}`) });
  return (
    <>
      <PageHeader
        title="Plans and pricing"
        description="What customers see on the pricing page. Prices are set in code (packages/constants), so changes ship with a release."
        actions={
          <Select value={country} onChange={(e) => setCountry(e.target.value)}>
            {MARKETS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </Select>
        }
      />
      {q.isLoading ? (
        <Loading />
      ) : q.isError ? (
        <ErrorState error={q.error} what="the plan catalogue" onRetry={() => q.refetch()} />
      ) : (
        <>
          <p className="mb-4 text-sm text-slate-500">
            {q.data!.market.country}: billed in {q.data!.market.currency} through {q.data!.market.gateway}
            {q.data!.market.discountPercentage ? `, ${q.data!.market.discountPercentage}% regional discount` : ''}.
          </p>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {q.data!.plans.map((p) => (
              <Card key={p.slug} title={p.name}>
                <p className="text-2xl font-semibold">{p.local?.formattedMonthly || `$${p.priceMonthly}`}<span className="text-sm font-normal text-slate-500"> / month</span></p>
                <p className="text-xs text-slate-500">{p.local?.formattedYearly || `$${p.priceYearly}`} yearly · USD base ${p.priceMonthly}</p>
                <h3 className="mt-4 text-xs font-semibold uppercase text-slate-500">Limits</h3>
                <ul className="mt-1 space-y-0.5 text-sm">
                  {Object.entries(p.limits).map(([k, v]) => <li key={k} className="flex justify-between"><span className="text-slate-600">{k}</span><span>{v.toLocaleString()}</span></li>)}
                </ul>
                <h3 className="mt-4 text-xs font-semibold uppercase text-slate-500">Unlocks</h3>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm">
                  {p.gatedFeatures.length ? p.gatedFeatures.map((f) => <li key={f.key}>{f.label}</li>) : <li className="list-none pl-0 text-slate-500">Core publishing only</li>}
                </ul>
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  );
}
