'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '../../lib/auth/auth-store';
import { useTenantStore } from '../../lib/tenant/tenant-store';
import { authApi } from '../../lib/api/auth';
import { socialApi } from '../../lib/api/social';
import { useSocialProviders } from '../../lib/query/hooks/use-social';
import { billingApi } from '../../lib/api/billing';
import { organizationsApi } from '../../lib/api/organizations';
import { workspacesApi } from '../../lib/api/workspaces';
import { Button, Input, Spinner } from '@voxera/ui';
import { getPppPricingForCountry, yearlySavingsPercent } from '@voxera/constants';
import { fmt } from '../../lib/i18n/format';

declare global {
  interface Window {
    Razorpay: any;
  }
}

const ROLES = [
  {
    id: 'creator',
    title: 'Creator / Influencer',
    desc: 'Solo creators, vloggers, artists, streamers & thought leaders',
    icon: (
      <svg className="h-6 w-6 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
      </svg>
    ),
    badge: 'Popular for Solo',
  },
  {
    id: 'small_business',
    title: 'Small Business / Brand',
    desc: 'Boutique shops, local businesses, e-commerce & high-growth startups',
    icon: (
      <svg className="h-6 w-6 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
      </svg>
    ),
    badge: 'Brand Growth',
  },
  {
    id: 'agency',
    title: 'Marketing Agency',
    desc: 'Managing client workspaces, multi-tier approvals & team members',
    icon: (
      <svg className="h-6 w-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
    badge: 'Multi-Client',
  },
  {
    id: 'enterprise',
    title: 'Enterprise Team',
    desc: 'Large organizations requiring enterprise governance, compliance & scale',
    icon: (
      <svg className="h-6 w-6 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
      </svg>
    ),
    badge: 'Security & Scale',
  },
];

const GOAL_OPTIONS = [
  '⚡ Multi-Channel Scheduling',
  '🪄 AI Post Generation & Ideas',
  '📈 Audience Analytics & Growth',
  '💬 Unified Social Inbox',
  '👥 Team & Client Approvals',
  '🎯 Brand Campaign Tracking',
];

const CHANNEL_COLORS: Record<string, string> = {
  youtube: 'text-red-500 bg-red-50 dark:bg-red-950/40',
  facebook: 'text-blue-600 bg-blue-50 dark:bg-blue-950/40',
  instagram: 'text-pink-500 bg-pink-50 dark:bg-pink-950/40',
  meta: 'text-pink-500 bg-pink-50 dark:bg-pink-950/40',
  linkedin: 'text-blue-600 bg-blue-50 dark:bg-blue-950/40',
  x: 'text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800',
  tiktok: 'text-cyan-500 bg-cyan-50 dark:bg-cyan-950/40',
  pinterest: 'text-red-600 bg-red-50 dark:bg-red-950/40',
  threads: 'text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800',
  bluesky: 'text-sky-500 bg-sky-50 dark:bg-sky-950/40',
  reddit: 'text-orange-600 bg-orange-50 dark:bg-orange-950/40',
  google_business: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40',
  mastodon: 'text-violet-600 bg-violet-50 dark:bg-violet-950/40',
  whatsapp: 'text-green-600 bg-green-50 dark:bg-green-950/40',
  telegram: 'text-sky-600 bg-sky-50 dark:bg-sky-950/40',
};

/** Networks that need extra details (Mastodon instance, Telegram bot token); set up on the Channels page. */
const SETUP_ON_CHANNELS_PAGE = new Set(['mastodon', 'telegram']);

interface ProviderInfo {
  provider: string;
  displayName: string;
  isConfigured: boolean;
}

const COMMON_TIMEZONES = [
  { label: 'Asia/Kolkata (IST +5:30) - India', value: 'Asia/Kolkata' },
  { label: 'UTC (Coordinated Universal Time)', value: 'UTC' },
  { label: 'America/New_York (Eastern Time)', value: 'America/New_York' },
  { label: 'America/Chicago (Central Time)', value: 'America/Chicago' },
  { label: 'America/Denver (Mountain Time)', value: 'America/Denver' },
  { label: 'America/Los_Angeles (Pacific Time)', value: 'America/Los_Angeles' },
  { label: 'Europe/London (GMT/BST)', value: 'Europe/London' },
  { label: 'Europe/Paris (CET/CEST)', value: 'Europe/Paris' },
  { label: 'Asia/Dubai (GST +4:00)', value: 'Asia/Dubai' },
  { label: 'Asia/Singapore (SGT +8:00)', value: 'Asia/Singapore' },
  { label: 'Asia/Tokyo (JST +9:00)', value: 'Asia/Tokyo' },
  { label: 'Australia/Sydney (AEST/AEDT)', value: 'Australia/Sydney' },
];

// Marketing copy only. Names, prices, limits and feature bullets come from the shared
// plan catalog in @voxera/constants so what we sell matches what the API enforces.
const PLAN_COPY: Record<string, { desc: string; badge: string; isPopular: boolean }> = {
  free: { desc: 'Perfect for creators getting started with social publishing', badge: 'Forever Free', isPopular: false },
  pro: { desc: 'For active creators & brands seeking AI automation and growth', badge: 'Most Popular', isPopular: true },
  business: { desc: 'For high-growth brands & marketing agencies managing scale', badge: 'Agencies', isPopular: false },
  enterprise: { desc: 'Custom security, SAML SSO, and dedicated success manager', badge: 'Enterprise', isPopular: false },
};

const PLANS = getPppPricingForCountry('IN', 'INR').plans.map((plan) => ({
  slug: plan.slug,
  name: plan.name,
  monthlyPrice: plan.priceMonthly,
  yearlyPrice: plan.priceYearly,
  features: plan.features,
  ...(PLAN_COPY[plan.slug] ?? { desc: '', badge: '', isPopular: false }),
}));

// Real saving of yearly billing, e.g. 10x monthly = 17%. Never hardcode this.
const YEARLY_SAVINGS_PERCENT = Math.max(
  ...PLANS.filter((plan) => plan.monthlyPrice > 0).map((plan) => yearlySavingsPercent(plan.monthlyPrice, plan.yearlyPrice))
);

export default function OnboardingPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { user, setUser, status, isInitialized } = useAuthStore();
  const {
    activeOrganization,
    setActiveOrganization,
    setActiveWorkspace,
    setAvailableOrganizations,
    setAvailableWorkspaces,
  } = useTenantStore();

  const [currentStep, setCurrentStep] = React.useState<number>(1);
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);

  // Form states
  const [selectedRole, setSelectedRole] = React.useState<string>('creator');
  const [selectedGoals, setSelectedGoals] = React.useState<string[]>([
    '⚡ Multi-Channel Scheduling',
    '🪄 AI Post Generation & Ideas',
  ]);
  const [intendedChannels, setIntendedChannels] = React.useState<string[]>(['youtube']);

  const [orgName, setOrgName] = React.useState<string>('');
  const [workspaceName, setWorkspaceName] = React.useState<string>('General');
  const [timezone, setTimezone] = React.useState<string>('Asia/Kolkata');

  // Plan Selection States
  const [selectedPlanSlug, setSelectedPlanSlug] = React.useState<string>('pro');
  const [billingInterval, setBillingInterval] = React.useState<'monthly' | 'yearly'>('monthly');
  const currency = 'INR';
  const [isProcessingPayment, setIsProcessingPayment] = React.useState<boolean>(false);

  // Connected accounts for Step 4
  const [connectedAccounts, setConnectedAccounts] = React.useState<any[]>([]);
  const [connectingProvider, setConnectingProvider] = React.useState<string | null>(null);
  const [pageNotice, setPageNotice] = React.useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [connectError, setConnectError] = React.useState<string | null>(null);
  const { data: providerResponse, isError: providersFailed } = useSocialProviders();
  const channels = React.useMemo<ProviderInfo[]>(() => {
    const raw = (Array.isArray(providerResponse) ? providerResponse : (providerResponse as any)?.providers || []) as ProviderInfo[];
    const ids = new Set(raw.map((item) => item.provider));
    // Facebook and Instagram have their own flows; hide the combined legacy "meta" entry.
    const list = raw.filter((item) => !(item.provider === 'meta' && ids.has('facebook') && ids.has('instagram')));
    // Networks you can connect right now first.
    return [...list].sort((a, b) => Number(b.isConfigured) - Number(a.isConfigured));
  }, [providerResponse]);
  const availableCount = channels.filter((item) => item.isConfigured).length;

  // Load Razorpay Checkout SDK dynamically
  React.useEffect(() => {
    if (typeof window !== 'undefined' && !document.getElementById('razorpay-sdk')) {
      const script = document.createElement('script');
      script.id = 'razorpay-sdk';
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  // Initialize data from current user and browser
  React.useEffect(() => {
    if (isInitialized && status === 'unauthenticated') {
      router.push('/login');
      return;
    }

    if (user) {
      if (user.onboardingStep && user.onboardingStep >= 1 && user.onboardingStep <= 5) {
        setCurrentStep(user.onboardingStep);
      }
      if (user.onboardingMetadata?.role) {
        setSelectedRole(user.onboardingMetadata.role);
      }
      if (user.onboardingMetadata?.primaryGoals?.length) {
        setSelectedGoals(user.onboardingMetadata.primaryGoals);
      }
      if (user.onboardingMetadata?.intendedChannels?.length) {
        setIntendedChannels(user.onboardingMetadata.intendedChannels);
      }
      if (user.onboardingMetadata?.selectedPlan) {
        setSelectedPlanSlug(user.onboardingMetadata.selectedPlan);
      }
      if (user.onboardingMetadata?.billingInterval) {
        setBillingInterval(user.onboardingMetadata.billingInterval);
      }

      const defaultOrgName = activeOrganization?.name || `${user.firstName || 'My'}'s Brand`;
      setOrgName(defaultOrgName);

      try {
        const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (detectedTz) setTimezone(detectedTz);
      } catch {
        setTimezone('Asia/Kolkata');
      }
    }
  }, [user, isInitialized, status, activeOrganization, router]);

  // Load connected accounts if on step 4
  React.useEffect(() => {
    if (status === 'authenticated' && currentStep === 4) {
      socialApi
        .listAccounts()
        .then((accounts) => setConnectedAccounts(accounts || []))
        .catch(() => setConnectedAccounts([]));
    }
  }, [status, currentStep]);

  const toggleGoal = (goal: string) => {
    setSelectedGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  };

  const handleSkip = async () => {
    setIsSubmitting(true);
    try {
      const res = await authApi.updateOnboarding({ skip: true });
      if (res?.user) setUser(res.user);
      router.push('/home');
    } catch {
      router.push('/home');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await authApi.updateOnboarding({
        step: 2,
        role: selectedRole as any,
        primaryGoals: selectedGoals,
        intendedChannels,
      });
      if (res?.user) setUser(res.user);
      setCurrentStep(2);
    } catch (err: any) {
      setPageNotice({ tone: 'error', text: err?.message || "We couldn't save your answers, but you can continue." });
      setCurrentStep(2);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStep2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await authApi.updateOnboarding({
        step: 3,
        organizationName: orgName.trim() || `${user?.firstName || 'My'}'s Brand`,
        workspaceName: workspaceName.trim() || 'General',
        timezone,
      });
      if (res?.user) setUser(res.user);

      // Refresh tenant lists in store
      const orgs = await organizationsApi.list();
      setAvailableOrganizations(orgs);
      if (orgs.length > 0) {
        setActiveOrganization(orgs[0]);
        const wsList = await workspacesApi.list();
        setAvailableWorkspaces(wsList);
        if (wsList.length > 0) setActiveWorkspace(wsList[0]);
      }

      setCurrentStep(3);
    } catch (err: any) {
      setPageNotice({ tone: 'error', text: err?.message || "We couldn't save your workspace settings." });
      setCurrentStep(3);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step 3 Plan Selection & Razorpay Checkout
  const handleSelectPlanAndCheckout = async (planSlug: string) => {
    setSelectedPlanSlug(planSlug);

    // Free Plan - Instant activation without payment
    if (planSlug === 'free') {
      setIsSubmitting(true);
      try {
        const res = await authApi.updateOnboarding({
          step: 4,
          selectedPlan: 'free',
          billingInterval,
          currency,
        });
        if (res?.user) setUser(res.user);
        setCurrentStep(4);
      } catch {
        setCurrentStep(4);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Paid Plan - Trigger 1-Click Razorpay UPI / Card Modal
    setIsProcessingPayment(true);
    try {
      const checkoutSession = await billingApi.createCheckoutSession({
        planSlug,
        gateway: 'razorpay',
        currency: 'INR',
        countryCode: 'IN',
        billingInterval,
      });

      if (window.Razorpay && checkoutSession.razorpayOrderId) {
        if (!checkoutSession.keyId) {
          throw new Error('Razorpay is not configured.');
        }
        const targetPlan = PLANS.find((p) => p.slug === planSlug) || PLANS[1];
        const options = {
          key: checkoutSession.keyId,
          amount: checkoutSession.amount,
          currency: checkoutSession.currency || 'INR',
          name: 'Voxera Platform',
          description: `${targetPlan.name} Plan (${billingInterval})`,
          order_id: checkoutSession.razorpayOrderId,
          handler: async (response: any) => {
            try {
              await billingApi.verifyRazorpayPayment({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                planSlug,
              });

              // Save onboarding plan selection
              const res = await authApi.updateOnboarding({
                step: 4,
                selectedPlan: planSlug as any,
                billingInterval,
                currency: 'INR',
              });
              if (res?.user) setUser(res.user);

              setPageNotice({ tone: 'success', text: 'Payment successful. Your plan is now active.' });
              setCurrentStep(4);
            } catch (err: any) {
              setPageNotice({ tone: 'error', text: err.message || "We couldn't confirm your payment yet. If money left your account, contact support and we'll sort it out." });
            }
          },
          prefill: {
            name: `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Creator',
            email: user?.email || '',
          },
          theme: {
            color: '#6366f1',
          },
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
      } else if (planSlug === 'free') {
        const res = await authApi.updateOnboarding({
          step: 4,
          selectedPlan: 'free' as any,
          billingInterval,
          currency,
        });
        if (res?.user) setUser(res.user);
        setCurrentStep(4);
      } else {
        throw new Error('Checkout did not return a payment order. The plan was not activated.');
      }
    } catch (err: any) {
      setPageNotice({ tone: 'error', text: err?.message || "We couldn't open checkout. Please try again." });
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleConnectProvider = async (provider: string) => {
    if (SETUP_ON_CHANNELS_PAGE.has(provider)) {
      router.push(`/social?connect=${provider}`);
      return;
    }
    try {
      setConnectError(null);
      setConnectingProvider(provider);
      const res = await socialApi.initiateConnect(provider);
      if (res?.authorizationUrl) {
        window.location.href = res.authorizationUrl;
      } else {
        throw new Error('No authorization URL returned');
      }
    } catch (err: any) {
      setConnectError(err?.message || `Couldn't start connecting ${provider}. Please try again.`);
      setConnectingProvider(null);
    }
  };

  const handleStep4Submit = async () => {
    setIsSubmitting(true);
    try {
      const res = await authApi.updateOnboarding({ step: 5 });
      if (res?.user) setUser(res.user);
      setCurrentStep(5);
    } catch {
      setCurrentStep(5);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFinalLaunch = async (destinationPath: string = '/home') => {
    setIsSubmitting(true);
    try {
      const res = await authApi.completeOnboarding();
      if (res?.user) setUser(res.user);
      router.push(destinationPath);
    } catch {
      router.push(destinationPath);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isInitialized || status === 'loading') {
    return (
      <div className="flex h-screen items-center justify-center bg-[#f6f7fb] dark:bg-slate-950">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  const stepsList = [
    { num: 1, name: 'Role & Goals' },
    { num: 2, name: 'Brand & Workspace' },
    { num: 3, name: 'Choose Plan' },
    { num: 4, name: 'Connect Channels' },
    { num: 5, name: 'Launchpad' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-primary-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-primary-950/20 text-slate-900 dark:text-slate-100 flex flex-col justify-between">
      {/* Top Navigation */}
      <header className="w-full border-b border-slate-200/80 bg-white/70 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/70 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-primary-600 to-indigo-500 flex items-center justify-center text-white font-black text-lg shadow-md shadow-primary-500/20">
              V
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">
                {'Voxera'}
              </span>
              <span className="hidden sm:inline-block ml-2 text-xs font-semibold px-2 py-0.5 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                🇮🇳 India-First Platform
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSkip}
              disabled={isSubmitting || isProcessingPayment}
              className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <T k="ui.onboarding.skipSetup" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col justify-center">
        {/* Multi-step progress header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            {stepsList.map((step, idx) => {
              const isPassed = currentStep > step.num;
              const isCurrent = currentStep === step.num;
              return (
                <div key={step.num} className="flex items-center flex-1 last:flex-none">
                  <div className="flex items-center gap-2 sm:gap-2.5">
                    <div
                      className={`h-7 w-7 sm:h-8 sm:w-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                        isPassed
                          ? 'bg-emerald-500 text-white shadow-sm'
                          : isCurrent
                          ? 'bg-primary-600 text-white ring-4 ring-primary-100 dark:ring-primary-900/50 shadow-md'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {isPassed ? '✓' : step.num}
                    </div>
                    <span
                      className={`hidden md:inline-block text-xs font-semibold transition-colors ${
                        isCurrent
                          ? 'text-primary-600 dark:text-primary-400 font-bold'
                          : isPassed
                          ? 'text-slate-900 dark:text-slate-200'
                          : 'text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      {step.name}
                    </span>
                  </div>
                  {idx < stepsList.length - 1 && (
                    <div
                      className={`flex-1 mx-1.5 sm:mx-3 h-1 rounded-full transition-all duration-500 ${
                        isPassed
                          ? 'bg-emerald-500'
                          : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {pageNotice && (
          <div
            role={pageNotice.tone === 'error' ? 'alert' : 'status'}
            className={`mb-4 flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              pageNotice.tone === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
            }`}
          >
            <span>{pageNotice.text}</span>
            <button type="button" aria-label={t('feedback.dismiss')} className="opacity-60 hover:opacity-100" onClick={() => setPageNotice(null)}>
              ×
            </button>
          </div>
        )}

        {/* STEP 1: Role & Goals */}
        {currentStep === 1 && (
          <div className="bg-white/90 dark:bg-slate-900/90 rounded-3xl border border-slate-200/90 dark:border-slate-800/90 p-6 sm:p-10 shadow-xl shadow-slate-200/40 dark:shadow-none backdrop-blur-sm">
            <div className="mb-6 text-center sm:text-left">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                <T k="ui.onboarding.tellUsAboutHowYou" />
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                <T k="ui.onboarding.weWillTailorYourWorkspace" />
              </p>
            </div>

            <form onSubmit={handleStep1Submit} className="space-y-8">
              {/* Persona Cards */}
              <div className="space-y-3">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  <T k="ui.onboarding.whichBestDescribesYou" />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {ROLES.map((role) => {
                    const isSelected = selectedRole === role.id;
                    return (
                      <div
                        key={role.id}
                        onClick={() => setSelectedRole(role.id)}
                        className={`relative p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'border-primary-500 bg-primary-50/40 dark:bg-primary-950/30 shadow-md shadow-primary-500/10'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30'
                        }`}
                      >
                        <div className="flex items-start gap-3.5">
                          <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 shadow-xs border border-slate-100 dark:border-slate-700/60">
                            {role.icon}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                                <T k={role.title} />
                              </h4>
                              {role.badge && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                  {role.badge}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                              {role.desc}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 flex justify-end">
                          <div
                            className={`h-5 w-5 rounded-full border flex items-center justify-center text-[10px] ${
                              isSelected
                                ? 'border-primary-500 bg-primary-500 text-white'
                                : 'border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {isSelected && '✓'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Primary Goals */}
              <div className="space-y-3">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  <T k="ui.onboarding.whatAreYourMainGoals" />
                </label>
                <div className="flex flex-wrap gap-2.5">
                  {GOAL_OPTIONS.map((goal) => {
                    const isSelected = selectedGoals.includes(goal);
                    return (
                      <button
                        type="button"
                        key={goal}
                        onClick={() => toggleGoal(goal)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all duration-200 border ${
                          isSelected
                            ? 'bg-primary-500 text-white border-primary-500 shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {goal}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleSkip}
                  disabled={isSubmitting}
                  className="text-xs text-slate-500"
                >
                  <T k="ui.onboarding.skipForNow" />
                </Button>
                <Button
                  type="submit"
                  variant="default"
                  disabled={isSubmitting}
                  className="px-6 font-bold shadow-md shadow-primary-500/20"
                >
                  {isSubmitting ? <Spinner size="sm" /> : 'Continue to Workspace Setup →'}
                </Button>
              </div>
            </form>
          </div>
        )}

        {/* STEP 2: Workspace & Brand Setup */}
        {currentStep === 2 && (
          <div className="bg-white/90 dark:bg-slate-900/90 rounded-3xl border border-slate-200/90 dark:border-slate-800/90 p-6 sm:p-10 shadow-xl shadow-slate-200/40 dark:shadow-none backdrop-blur-sm">
            <div className="mb-6 text-center sm:text-left">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                <T k="ui.onboarding.configureYourBrandDefaultWorkspace" />
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                <T k="ui.onboarding.workspacesIsolateSocialChannelsMedia" />
              </p>
            </div>

            <form onSubmit={handleStep2Submit} className="space-y-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                    <T k="ui.onboarding.brandOrganizationName" />
                  </label>
                  <Input
                    type="text"
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder={t('ui.onboarding.eGAcmeMediaOr')}
                    className="w-full text-base font-semibold"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    <T k="ui.onboarding.thisIsYourOverarchingEntity" />
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                    <T k="ui.workspacesWorkspaceIdSettings.workspaceName" />
                  </label>
                  <Input
                    type="text"
                    required
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    placeholder={t('ui.onboarding.eGGeneralOrMain')}
                    className="w-full text-base font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                    <T k="ui.onboarding.primaryTimezoneForScheduling" />
                  </label>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-xs focus:border-primary-500 focus:outline-hidden focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        <T k={tz.label} />
                      </option>
                    ))}
                  </select>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    <T k="ui.onboarding.yourScheduledPostsAndCalendar" />
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrentStep(1)}
                  disabled={isSubmitting}
                  className="text-xs"
                >
                  ← Back
                </Button>
                <Button
                  type="submit"
                  variant="default"
                  disabled={isSubmitting}
                  className="px-6 font-bold shadow-md shadow-primary-500/20"
                >
                  {isSubmitting ? <Spinner size="sm" /> : 'Continue to Plan Selection →'}
                </Button>
              </div>
            </form>
          </div>
        )}

        {/* STEP 3: Choose Your Plan & Razorpay Checkout */}
        {currentStep === 3 && (
          <div className="bg-white/90 dark:bg-slate-900/90 rounded-3xl border border-slate-200/90 dark:border-slate-800/90 p-6 sm:p-8 shadow-xl shadow-slate-200/40 dark:shadow-none backdrop-blur-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-bold mb-2">
                  <span>🇮🇳 India-First Pricing &amp; Razorpay UPI</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  <T k="ui.onboarding.chooseTheRightPlanFor" />
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  <T k="ui.onboarding.allUserCapabilitiesAiLimits" />
                </p>
              </div>

              {/* Billing Cycle Toggle */}
              <div className="flex items-center gap-2 p-1.5 bg-slate-100 dark:bg-slate-800/70 rounded-2xl border border-slate-200 dark:border-slate-700/60 shrink-0 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setBillingInterval('monthly')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    billingInterval === 'monthly'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  <T k="ui.settingsBilling.monthly" />
                </button>
                <button
                  type="button"
                  onClick={() => setBillingInterval('yearly')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 ${
                    billingInterval === 'yearly'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  <span><T k="ui.onboarding.yearly" /></span>
                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    -{YEARLY_SAVINGS_PERCENT}%
                  </span>
                </button>
              </div>
            </div>

            {/* Plan Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {PLANS.map((plan) => {
                const isSelected = selectedPlanSlug === plan.slug;
                const price =
                  billingInterval === 'yearly'
                    ? Math.round(plan.yearlyPrice / 12)
                    : plan.monthlyPrice;

                return (
                  <div
                    key={plan.slug}
                    onClick={() => setSelectedPlanSlug(plan.slug)}
                    className={`relative p-5 rounded-3xl border-2 transition-all flex flex-col justify-between cursor-pointer ${
                      plan.isPopular
                        ? 'border-primary-500 bg-primary-50/30 dark:bg-primary-950/20 shadow-lg shadow-primary-500/10'
                        : isSelected
                        ? 'border-slate-900 dark:border-white bg-slate-50/50 dark:bg-slate-800/40'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/60'
                    }`}
                  >
                    {plan.badge && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                        <span
                          className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-xs ${
                            plan.isPopular
                              ? 'bg-primary-600 text-white'
                              : 'bg-slate-800 text-slate-100 dark:bg-slate-200 dark:text-slate-900'
                          }`}
                        >
                          {plan.badge}
                        </span>
                      </div>
                    )}

                    <div>
                      <div className="mt-1">
                        <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                          {plan.name}
                        </h4>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 min-h-[32px]">
                          {plan.desc}
                        </p>
                      </div>

                      <div className="mt-3 mb-4 pb-3 border-b border-slate-200 dark:border-slate-800">
                        <div className="flex items-baseline gap-1">
                          <span className="text-2xl font-black text-slate-900 dark:text-white">
                            {price === 0 ? '₹0' : `₹${fmt.number(price)}`}
                          </span>
                          <span className="text-xs text-slate-400">/mo</span>
                        </div>
                        {billingInterval === 'yearly' && plan.yearlyPrice > 0 && (
                          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold block mt-0.5">
                            Billed ₹{fmt.number(plan.yearlyPrice)} annually (Save {yearlySavingsPercent(plan.monthlyPrice, plan.yearlyPrice)}%)
                          </span>
                        )}
                      </div>

                      {/* Feature Bullet List */}
                      <ul className="space-y-2 mb-6">
                        {plan.features.map((feat, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                            <span className="text-emerald-500 font-bold shrink-0">✓</span>
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      {plan.slug === 'free' ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isProcessingPayment}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectPlanAndCheckout('free');
                          }}
                          className="w-full font-bold text-xs"
                        >
                          <T k="ui.onboarding.chooseStarterFree" />
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant={plan.isPopular ? 'default' : 'outline'}
                          size="sm"
                          disabled={isProcessingPayment}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectPlanAndCheckout(plan.slug);
                          }}
                          className="w-full font-bold text-xs shadow-xs"
                        >
                          {isProcessingPayment && selectedPlanSlug === plan.slug ? (
                            <Spinner size="xs" />
                          ) : (
                            'Pay with Razorpay ⚡'
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Indian Payment Gateway Highlights */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <span className="text-base">🛡️</span>
                <span>
                  <T k="ui.onboarding.razorpaySecuredPaymentsSupports" />{' '}<strong><T k="ui.onboarding.upiGpayPhonepePaytm" /></strong>, NetBanking, Debit &amp; Credit Cards, and GST Invoicing.
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleSelectPlanAndCheckout('free')}
                className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline shrink-0 text-left sm:text-right"
              >
                <T k="ui.onboarding.continueWithFreePlanSkip" />
              </button>
            </div>

            {/* Action Buttons */}
            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(2)}
                disabled={isSubmitting || isProcessingPayment}
                className="text-xs"
              >
                ← Back
              </Button>
              <Button
                type="button"
                variant="default"
                onClick={() => handleSelectPlanAndCheckout(selectedPlanSlug)}
                disabled={isSubmitting || isProcessingPayment}
                className="px-6 font-bold shadow-md shadow-primary-500/20"
              >
                {isSubmitting || isProcessingPayment ? <Spinner size="sm" /> : 'Continue to Channels →'}
              </Button>
            </div>
          </div>
        )}

        {/* STEP 4: Connect Social Channels */}
        {currentStep === 4 && (
          <div className="bg-white/90 dark:bg-slate-900/90 rounded-3xl border border-slate-200/90 dark:border-slate-800/90 p-6 sm:p-10 shadow-xl shadow-slate-200/40 dark:shadow-none backdrop-blur-sm">
            <div className="mb-6 text-center sm:text-left">
              {channels.length > 0 && (
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold mb-2">
                  <span>
                    {availableCount} of {channels.length} networks available
                  </span>
                </div>
              )}
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                <T k="ui.onboarding.connectYourSocialAccounts" />
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                <T k="ui.onboarding.linkYourSocialProfilesTo" />
              </p>
            </div>

            {connectError && (
              <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                {connectError}
              </p>
            )}
            {providersFailed && (
              <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                <T k="ui.onboarding.weCouldnAposTLoad" />
              </p>
            )}

            {/* Channels Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-8">
              {channels.map((ch) => {
                const connectedAcc = connectedAccounts.find(
                  (a) => a.provider?.toLowerCase() === ch.provider.toLowerCase()
                );
                const isConnected = Boolean(connectedAcc);
                const needsSetup = SETUP_ON_CHANNELS_PAGE.has(ch.provider);

                return (
                  <div
                    key={ch.provider}
                    className={`p-4 rounded-2xl border transition-all flex items-center justify-between ${
                      isConnected
                        ? 'border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30'
                    } ${!ch.isConfigured && !isConnected ? 'opacity-60' : ''}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center font-black ${CHANNEL_COLORS[ch.provider] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>
                        {ch.displayName.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <h4 className="truncate text-sm font-bold text-slate-900 dark:text-white">{ch.displayName}</h4>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {isConnected
                            ? connectedAcc.displayName || `@${connectedAcc.username}` || 'Connected'
                            : !ch.isConfigured
                            ? 'Not available yet'
                            : needsSetup
                            ? 'Needs a few details to connect'
                            : 'Sign in to connect'}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isConnected ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300 text-xs font-bold">
                          <span>✓</span>{' '}<T k="ui.onboarding.connected" />
                        </span>
                      ) : ch.isConfigured ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={connectingProvider === ch.provider}
                          onClick={() => handleConnectProvider(ch.provider)}
                          className="font-bold text-xs shadow-xs"
                        >
                          {connectingProvider === ch.provider ? <Spinner size="xs" /> : needsSetup ? 'Set up' : 'Connect'}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Action Buttons */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(3)}
                disabled={isSubmitting}
                className="text-xs"
              >
                ← Back
              </Button>
              <Button
                type="button"
                variant="default"
                onClick={handleStep4Submit}
                disabled={isSubmitting}
                className="px-6 font-bold shadow-md shadow-primary-500/20"
              >
                {isSubmitting ? <Spinner size="sm" /> : 'Continue to Launchpad →'}
              </Button>
            </div>
          </div>
        )}

        {/* STEP 5: AI Launchpad & Final Celebration */}
        {currentStep === 5 && (
          <div className="bg-white/90 dark:bg-slate-900/90 rounded-3xl border border-slate-200/90 dark:border-slate-800/90 p-6 sm:p-10 shadow-xl shadow-slate-200/40 dark:shadow-none backdrop-blur-sm text-center sm:text-left">
            <div className="mb-8">
              <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-500 text-white text-2xl shadow-lg shadow-orange-500/30 mb-4">
                🚀
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                <T k="ui.onboarding.youAreAllSetTo" />
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                <T k="ui.onboarding.yourWorkspaceAndPlanLimits" />
              </p>
            </div>

            {/* Launchpad Option Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
              <div
                onClick={() => handleFinalLaunch('/')}
                className="p-5 rounded-2xl border-2 border-primary-200 dark:border-primary-900/50 bg-primary-50/50 dark:bg-primary-950/30 hover:border-primary-500 transition-all cursor-pointer flex flex-col justify-between group text-left"
              >
                <div>
                  <div className="h-10 w-10 rounded-xl bg-primary-500 text-white flex items-center justify-center text-lg mb-3 shadow-md shadow-primary-500/30 group-hover:scale-105 transition-transform">
                    🪄
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400">
                    <T k="ui.onboarding.draftFirstPostWithAi" />
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    <T k="ui.onboarding.generateEngagingCaptionsHashtagsAmp" />
                  </p>
                </div>
                <div className="mt-4 text-xs font-bold text-primary-600 dark:text-primary-400 flex items-center gap-1">
                  <T k="ui.onboarding.startWithAi" />
                </div>
              </div>

              <div
                onClick={() => handleFinalLaunch('/')}
                className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 hover:border-slate-300 dark:hover:border-slate-700 transition-all cursor-pointer flex flex-col justify-between group text-left"
              >
                <div>
                  <div className="h-10 w-10 rounded-xl bg-blue-500 text-white flex items-center justify-center text-lg mb-3 shadow-md shadow-blue-500/30 group-hover:scale-105 transition-transform">
                    📅
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    <T k="ui.onboarding.publishingCalendar" />
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    <T k="ui.onboarding.viewInteractiveWeeklyAndMonthly" />
                  </p>
                </div>
                <div className="mt-4 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <T k="ui.home.openCalendar" />
                </div>
              </div>

              <div
                onClick={() => handleFinalLaunch('/home')}
                className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 hover:border-slate-300 dark:hover:border-slate-700 transition-all cursor-pointer flex flex-col justify-between group text-left"
              >
                <div>
                  <div className="h-10 w-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center text-lg mb-3 shadow-md shadow-emerald-500/30 group-hover:scale-105 transition-transform">
                    📊
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    <T k="ui.onboarding.dashboardOverview" />
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    <T k="ui.onboarding.trackUnifiedAnalyticsRealTime" />
                  </p>
                </div>
                <div className="mt-4 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <T k="ui.onboarding.goToHome" />
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(4)}
                disabled={isSubmitting}
                className="text-xs"
              >
                ← Back
              </Button>
              <Button
                type="button"
                variant="default"
                onClick={() => handleFinalLaunch('/home')}
                disabled={isSubmitting}
                className="px-8 font-extrabold shadow-lg shadow-primary-500/25 text-sm"
              >
                {isSubmitting ? <Spinner size="sm" /> : 'Enter Dashboard 🚀'}
              </Button>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="w-full py-4 text-center text-xs text-slate-400 border-t border-slate-200/60 dark:border-slate-800/60">
        © {new Date().getFullYear()} Voxera Platform Inc. All rights reserved.
      </footer>
    </div>
  );
}
