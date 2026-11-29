'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button, Badge, Spinner } from '@voxera/ui';
import { billingApi, PlanCatalogResponse, SubscriptionInfo, PlanInfo } from '../../../../lib/api/billing';
import { planUpgradeMessage } from '../../../../lib/billing/plan-error';
import { notify } from '@/lib/feedback/notify';
import { fmt } from '../../../../lib/i18n/format';
import { AddonsSection } from '../../../../features/billing/addons-section';
import { useHasPermission } from '../../../../lib/permissions/use-permission';

declare global {
  interface Window {
    Razorpay: any;
  }
}

export default function BillingOverviewPage() {
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [catalog, setCatalog] = useState<PlanCatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const canManageBilling = useHasPermission('billing:manage');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  // Country & Pricing state
  const [selectedCountry, setSelectedCountry] = useState('US');
  const [billingInterval, setBillingInterval] = useState<'monthly' | 'yearly'>('monthly');
  const [selectedGateway, setSelectedGateway] = useState<'auto' | 'stripe' | 'razorpay' | 'paypal'>('auto');

  // Checkout modal
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [targetPlan, setTargetPlan] = useState<PlanInfo | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [subData, catalogData] = await Promise.all([
          billingApi.getSubscription(),
          billingApi.getPlans(selectedCountry),
        ]);
        setSubscription(subData);
        setCatalog(catalogData);
        setLoadError(null);
      } catch (err) {
        setLoadError(planUpgradeMessage(err, 'Could not load billing for this organization.'));
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [selectedCountry]);

  // Load Razorpay Script dynamically for India checkouts
  useEffect(() => {
    if (!document.getElementById('razorpay-sdk')) {
      const script = document.createElement('script');
      script.id = 'razorpay-sdk';
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  const handleCountryChange = async (country: string) => {
    setSelectedCountry(country);
    setLoading(true);
    try {
      const res = await billingApi.getPlans(country);
      setCatalog(res);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenUpgrade = (plan: PlanInfo) => {
    setTargetPlan(plan);
    setSelectedGateway(catalog?.recommendedGateway || 'stripe');
    setShowCheckoutModal(true);
  };

  const handleProceedCheckout = async () => {
    if (!targetPlan) return;
    setCheckoutLoading(true);

    try {
      const res = await billingApi.createCheckoutSession({
        planSlug: targetPlan.slug,
        gateway: selectedGateway,
        currency: catalog?.currency || 'USD',
        countryCode: selectedCountry,
        billingInterval,
      });

      if (res.gateway === 'razorpay' && window.Razorpay && res.razorpayOrderId) {
        if (!res.keyId) {
          throw new Error('Razorpay is not configured.');
        }
        const options = {
          key: res.keyId,
          amount: res.amount,
          currency: res.currency || 'INR',
          name: 'Voxera Enterprise',
          description: `${targetPlan.name} Subscription (${billingInterval})`,
          order_id: res.razorpayOrderId,
          handler: async (response: any) => {
            try {
              await billingApi.verifyRazorpayPayment({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                planSlug: targetPlan.slug,
              });
              notify.success('Payment successful! Your subscription is now active.');
              setShowCheckoutModal(false);
              const updatedSub = await billingApi.getSubscription();
              setSubscription(updatedSub);
            } catch (err: any) {
              notify.error(err.message || 'Payment verification failed');
            }
          },
          theme: {
            color: '#4f46e5',
          },
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
        setCheckoutLoading(false);
      } else if (res.url) {
        // Redirect to Stripe Checkout or Hosted Session
        window.location.href = res.url;
      } else {
        notify.error('Checkout is not configured. No plan was activated.');
        setCheckoutLoading(false);
      }
    } catch (err: any) {
      notify.error(err.message || 'Failed to start checkout session');
      setCheckoutLoading(false);
    }
  };

  if (loading && !catalog) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="md" color="primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-6xl mx-auto p-4 sm:p-6">
      {loadError ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
          {loadError}
        </div>
      ) : null}
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="ui.settingsBilling.subscriptionGlobalBilling" />
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            <T k="ui.settingsBilling.manageYourMultiTenantOrganization" />
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/settings/billing/usage">
            <Button variant="outline" size="sm"><T k="ui.settingsBilling.usageLimits" /></Button>
          </Link>
          <Link href="/settings/billing/invoices">
            <Button variant="outline" size="sm"><T k="ui.settingsBilling.invoices" /></Button>
          </Link>
        </div>
      </div>

      {/* Active Subscription Status Card */}
      {subscription && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-3">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {subscription.planName}
                </h3>
                <Badge variant="success" size="sm" className="capitalize">
                  {subscription.status.toUpperCase()}
                </Badge>
                {subscription.provider && (
                  <Badge variant="outline" size="sm" className="uppercase font-mono text-[10px]">
                    <T k="ui.settingsBilling.via" />{' '}{subscription.provider}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                <T k="ui.settingsBilling.renewsOn" />{' '}{fmt.date(subscription.currentPeriodEnd)} &bull;{' '}
                <T k="ui.settingsBilling.currency" />{' '}<span className="font-semibold">{subscription.currency || 'USD'}</span>
              </p>
            </div>

            <div className="text-left sm:text-right">
              <span className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                {catalog?.currencySymbol || '$'}{subscription.priceMonthly}
              </span>
              <span className="text-xs text-slate-400 font-semibold"> / month</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-950/40">
              <span className="text-slate-400 block mb-1"><T k="ui.settingsBilling.teamSeats" /></span>
              <span className="font-bold text-slate-900 dark:text-white text-sm">
                {subscription.seatsCount}{' '}<T k="ui.settingsBilling.seatsIncluded" />
              </span>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-950/40">
              <span className="text-slate-400 block mb-1"><T k="cmd.workspaces" /></span>
              <span className="font-bold text-slate-900 dark:text-white text-sm">
                <T k="ui.settingsBilling.upTo" />{' '}{subscription.workspacesLimit}{' '}<T k="cmd.workspaces" />
              </span>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-950/40">
              <span className="text-slate-400 block mb-1"><T k="ui.settingsBilling.connectedSocialAccounts" /></span>
              <span className="font-bold text-slate-900 dark:text-white text-sm">
                <T k="ui.settingsBilling.upTo" />{' '}{subscription.accountsLimit}{' '}<T k="ui.settingsBilling.accounts" />
              </span>
            </div>
          </div>
        </div>
      )}

      <AddonsSection canManage={canManageBilling} />

      {/* Country & Currency Selector Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            <T k="ui.settingsBilling.regionalPricingPpp" />
          </span>
          <select
            value={selectedCountry}
            onChange={(e) => handleCountryChange(e.target.value)}
            className="text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2 text-slate-900 dark:text-white cursor-pointer"
          >
            <option value="US">🇺🇸 United States (USD $)</option>
            <option value="IN">🇮🇳 India (INR ₹ - PPP 55% Off)</option>
            <option value="GB">🇬🇧 United Kingdom (GBP £)</option>
            <option value="DE">🇪🇺 European Union (EUR €)</option>
            <option value="CA">🇨🇦 Canada (CAD $)</option>
            <option value="AU">🇦🇺 Australia (AUD $)</option>
            <option value="SG">🇸🇬 Singapore (SGD $)</option>
            <option value="BR">🇧🇷 Brazil (BRL R$)</option>
            <option value="AE">🇦🇪 United Arab Emirates (AED)</option>
          </select>

          {catalog?.discountPercentage && catalog.discountPercentage > 0 ? (
            <Badge variant="primary" size="sm">
              {catalog.discountPercentage}% Regional PPP Discount Applied
            </Badge>
          ) : null}
        </div>

        {/* Monthly vs Yearly Toggle */}
        <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setBillingInterval('monthly')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              billingInterval === 'monthly'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <T k="ui.settingsBilling.monthly" />
          </button>
          <button
            type="button"
            onClick={() => setBillingInterval('yearly')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
              billingInterval === 'yearly'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <span><T k="ui.settingsBilling.annual" /></span>
            <span className="text-[10px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-1.5 py-0.5 rounded font-bold">
              2 Months Free
            </span>
          </button>
        </div>
      </div>

      {/* Plan Catalog Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {catalog?.plans
          .filter((p) => p.slug !== 'free')
          .map((plan) => (
            <div
              key={plan.slug}
              className={`rounded-2xl border bg-white p-6 shadow-sm dark:bg-slate-900 flex flex-col justify-between transition-all ${
                plan.slug === 'pro'
                  ? 'border-indigo-600 ring-2 ring-indigo-600/20 dark:border-indigo-500'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-bold text-slate-900 dark:text-white text-lg">{plan.name}</h3>
                  {plan.slug === 'pro' && <Badge variant="primary"><T k="ui.settingsBilling.mostPopular" /></Badge>}
                </div>

                <div className="mb-6">
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                      {billingInterval === 'yearly' ? plan.formattedYearly : plan.formattedMonthly}
                    </span>
                    <span className="text-xs text-slate-400 font-semibold">
                      / {billingInterval === 'yearly' ? 'year' : 'month'}
                    </span>
                  </div>
                  {billingInterval === 'yearly' && (
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
                      <T k="ui.settingsBilling.billedAnnually" />{plan.formattedMonthly}/mo equivalent)
                    </p>
                  )}
                </div>

                <div className="space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-4 mb-6">
                  {plan.features.map((f, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <span className="text-indigo-600 dark:text-indigo-400 font-bold">✓</span>
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              </div>

              <Button
                variant={plan.slug === 'pro' ? 'primary' : 'outline'}
                fullWidth
                onClick={() => handleOpenUpgrade(plan)}
              >
                <T k="ui.settingsBilling.choose" />{' '}{plan.name}
              </Button>
            </div>
          ))}
      </div>

      {/* Multi-Gateway Checkout Modal */}
      {showCheckoutModal && targetPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-6 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-lg">
                  <T k="ui.settingsBilling.upgradeTo" />{' '}{targetPlan.name}
                </h3>
                <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
                  {billingInterval === 'yearly' ? targetPlan.formattedYearly : targetPlan.formattedMonthly} &bull; {catalog?.currency}
                </p>
              </div>
              <button
                onClick={() => setShowCheckoutModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm"
              >
                ✕
              </button>
            </div>

            {/* Select Gateway */}
            <div className="space-y-3">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                <T k="ui.settingsBilling.selectPreferredPaymentMethod" />
              </label>

              {/* Razorpay Option (India / UPI) */}
              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                  selectedGateway === 'razorpay'
                    ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="gateway"
                  value="razorpay"
                  checked={selectedGateway === 'razorpay'}
                  onChange={() => setSelectedGateway('razorpay')}
                  className="mt-1 text-indigo-600"
                />
                <div className="flex-1">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-900 dark:text-white text-sm">
                      <T k="ui.settingsBilling.upiNetbankingIndianCards" />
                    </span>
                    <Badge variant="success" size="sm"><T k="ui.settingsBilling.razorpay" /></Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    <T k="ui.settingsBilling.googlePayPhonepePaytmRupay" />
                  </p>
                </div>
              </label>

              {/* Stripe Option (International Cards & Apple Pay) */}
              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                  selectedGateway === 'stripe'
                    ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="gateway"
                  value="stripe"
                  checked={selectedGateway === 'stripe'}
                  onChange={() => setSelectedGateway('stripe')}
                  className="mt-1 text-indigo-600"
                />
                <div className="flex-1">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-900 dark:text-white text-sm">
                      <T k="ui.settingsBilling.creditDebitCardApplePay" />
                    </span>
                    <Badge variant="primary" size="sm"><T k="ui.settingsBilling.stripe" /></Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    <T k="ui.settingsBilling.visaMastercardAmericanExpressApple" />
                  </p>
                </div>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => setShowCheckoutModal(false)}
                disabled={checkoutLoading}
              >
                <T k="feedback.cancel" />
              </Button>
              <Button
                variant="primary"
                onClick={handleProceedCheckout}
                isLoading={checkoutLoading}
              >
                <T k="ui.settingsBilling.pay" />{' '}{billingInterval === 'yearly' ? targetPlan.formattedYearly : targetPlan.formattedMonthly}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
