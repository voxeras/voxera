'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Badge } from '@voxera/ui';
import { billingApi, type BillingAddon } from '../../lib/api/billing';
import { notify } from '../../lib/feedback/notify';
import { useI18n } from '../../lib/i18n/provider';
import { fmt } from '../../lib/i18n/format';

const errorText = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

/** Paid extras on top of the plan: buy, see what's on, remove. */
export function AddonsSection({ canManage }: { canManage: boolean }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const q = useQuery({ queryKey: ['billing', 'addons'], queryFn: () => billingApi.addons() });
  const [confirming, setConfirming] = React.useState<{ slug: string; action: 'buy' | 'remove' } | null>(null);

  const refresh = () => client.invalidateQueries({ queryKey: ['billing'] });

  const buy = useMutation({
    mutationFn: async (addon: BillingAddon) => {
      const res = await billingApi.buyAddon(addon.slug);
      if (res.status === 'active') return 'active' as const;
      // Razorpay: pay for the rest of the period in the checkout window, then confirm.
      if (typeof window === 'undefined' || !window.Razorpay) throw new Error(t('addons.checkoutMissing'));
      return new Promise<'active' | 'closed'>((resolve, reject) => {
        const rzp = new window.Razorpay({
          key: res.keyId,
          amount: res.amount,
          currency: res.currency,
          name: 'Voxera',
          description: res.name,
          order_id: res.razorpayOrderId,
          handler: async (payment: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
            try {
              await billingApi.confirmAddonRazorpay(payment);
              resolve('active');
            } catch (err) {
              reject(err);
            }
          },
          modal: { ondismiss: () => resolve('closed') },
        });
        rzp.open();
      });
    },
    onSuccess: (result, addon) => {
      setConfirming(null);
      if (result === 'active') notify.success(t('addons.added', { name: addon.name }));
      refresh();
    },
    onError: (err) => notify.error(errorText(err, t('addons.failed'))),
  });

  const remove = useMutation({
    mutationFn: (addon: BillingAddon) => billingApi.cancelAddon(addon.slug),
    onSuccess: (res, addon) => {
      setConfirming(null);
      notify.success(res.until ? t('addons.removedLater', { name: addon.name, date: fmt.date(res.until) }) : t('addons.removed', { name: addon.name }));
      refresh();
    },
    onError: (err) => notify.error(errorText(err, t('addons.failed'))),
  });

  const data = q.data;
  if (!data) return null;
  const paidPlan = data.plan !== 'free';

  return (
    <section id="addons" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{t('addons.title')}</h2>
        <p className="mt-1 text-sm text-slate-500">{paidPlan ? t('addons.subtitle') : t('addons.needPlan')}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {data.addons.map((a) => {
          const isConfirming = confirming?.slug === a.slug;
          return (
            <div key={a.slug} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-slate-900 dark:text-white">{a.name}</h3>
                {a.active ? (
                  <Badge variant={a.cancelAtPeriodEnd ? 'warning' : 'success'} size="sm">
                    {a.cancelAtPeriodEnd ? t('addons.ending') : t('addons.on')}
                  </Badge>
                ) : null}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300"><T k={a.description} /></p>
              {a.unlocks.length ? <p className="text-xs text-slate-500">{t('addons.unlocks', { features: a.unlocks.join(', ') })}</p> : null}
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t('addons.perMonth', { price: fmt.currency(a.price.monthly, a.price.currency) })}
              </p>
              {a.active && a.cancelAtPeriodEnd && a.paidThrough ? (
                <p className="text-xs text-amber-700">{t('addons.endsOn', { date: fmt.date(a.paidThrough) })}</p>
              ) : null}
              <div className="mt-auto space-y-2">
                {isConfirming ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {confirming!.action === 'buy'
                      ? data.provider === 'razorpay'
                        ? t('addons.confirmBuyRazorpay')
                        : t('addons.confirmBuyStripe')
                      : data.provider === 'razorpay'
                        ? t('addons.confirmRemoveRazorpay')
                        : t('addons.confirmRemoveStripe')}
                  </p>
                ) : null}
                {!canManage ? (
                  <p className="text-xs text-slate-500">{t('addons.askOwner')}</p>
                ) : a.active && !a.cancelAtPeriodEnd ? (
                  isConfirming ? (
                    <div className="flex gap-2">
                      <Button size="sm" variant="danger" isLoading={remove.isPending} onClick={() => remove.mutate(a)}>
                        {t('addons.remove')}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
                        {t('addons.keep')}
                      </Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setConfirming({ slug: a.slug, action: 'remove' })}>
                      {t('addons.remove')}
                    </Button>
                  )
                ) : a.available ? (
                  isConfirming ? (
                    <div className="flex gap-2">
                      <Button size="sm" isLoading={buy.isPending} onClick={() => buy.mutate(a)}>
                        {a.cancelAtPeriodEnd ? t('addons.keep') : t('addons.confirm')}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
                        {t('addons.notNow')}
                      </Button>
                    </div>
                  ) : (
                    <Button size="sm" onClick={() => (a.cancelAtPeriodEnd ? buy.mutate(a) : setConfirming({ slug: a.slug, action: 'buy' }))} isLoading={buy.isPending && buy.variables?.slug === a.slug}>
                      {a.cancelAtPeriodEnd ? t('addons.keep') : t('addons.add')}
                    </Button>
                  )
                ) : (
                  <p className="text-xs text-slate-500">{paidPlan ? t('addons.fromPlan', { plan: a.minimumPlan }) : t('addons.needPlanShort')}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
