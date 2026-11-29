'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { Button } from '@voxera/ui';
import { ThemeToggle } from '../components/layout/theme-toggle';
import { useAuthStore } from '../lib/auth/auth-store';
import { getPppPricingForCountry, yearlySavingsPercent } from '@voxera/constants';

// Public pricing comes from the same catalog the API bills and enforces.
const LANDING_PLANS = getPppPricingForCountry('US', 'USD').plans;
const LANDING_YEARLY_SAVINGS = Math.max(
  ...LANDING_PLANS.filter((plan) => plan.priceMonthly > 0).map((plan) =>
    yearlySavingsPercent(plan.priceMonthly, plan.priceYearly)
  )
);
const LANDING_PLAN_TAGLINES: Record<string, string> = {
  free: 'For creators getting started',
  pro: 'For growing marketing teams',
  business: 'For agencies and multi-brand teams',
  enterprise: 'For global brands with security needs',
};

const SUPPORTED_NETWORKS = [
  { name: 'YouTube', color: 'from-red-500/20 to-red-600/10', border: 'border-red-500/30', text: 'text-red-500', icon: '▶', note: 'Publish, comments, captions' },
  { name: 'Instagram', color: 'from-pink-500/20 to-purple-600/10', border: 'border-pink-500/30', text: 'text-pink-500', icon: '📸', note: 'Publish, inbox, insights' },
  { name: 'Facebook', color: 'from-blue-600/20 to-blue-700/10', border: 'border-blue-500/30', text: 'text-blue-500', icon: '👥', note: 'Publish, inbox, insights' },
  { name: 'Threads', color: 'from-slate-700/20 to-slate-900/10', border: 'border-slate-500/30', text: 'text-slate-300', icon: '🧵', note: 'Publish and replies' },
  { name: 'LinkedIn', color: 'from-sky-600/20 to-blue-600/10', border: 'border-sky-500/30', text: 'text-sky-400', icon: '💼', note: 'Publish, inbox, insights' },
  { name: 'X', color: 'from-slate-800/20 to-black/10', border: 'border-slate-600/30', text: 'text-slate-200', icon: '𝕏', note: 'Publish and replies' },
  { name: 'TikTok', color: 'from-cyan-500/20 to-pink-500/10', border: 'border-cyan-500/30', text: 'text-cyan-400', icon: '🎵', note: 'Publish and comment replies' },
  { name: 'Pinterest', color: 'from-red-600/20 to-rose-600/10', border: 'border-rose-500/30', text: 'text-rose-400', icon: '📌', note: 'Publish (no desk replies)' },
  { name: 'Bluesky', color: 'from-sky-400/20 to-blue-500/10', border: 'border-sky-400/30', text: 'text-sky-300', icon: '🦋', note: 'Publish and replies' },
  { name: 'Reddit', color: 'from-orange-500/20 to-orange-700/10', border: 'border-orange-500/30', text: 'text-orange-400', icon: 'R', note: 'Publish and replies' },
  { name: 'Google Business', color: 'from-emerald-500/20 to-blue-500/10', border: 'border-emerald-500/30', text: 'text-emerald-400', icon: 'G', note: 'Publish and reviews' },
  { name: 'Mastodon', color: 'from-violet-500/20 to-indigo-600/10', border: 'border-violet-500/30', text: 'text-violet-300', icon: 'M', note: 'Publish and replies' },
  { name: 'WhatsApp', color: 'from-green-500/20 to-emerald-600/10', border: 'border-green-500/30', text: 'text-green-400', icon: 'W', note: 'Inbox and templates only' },
  { name: 'Telegram', color: 'from-sky-500/20 to-blue-600/10', border: 'border-sky-500/30', text: 'text-sky-400', icon: 'T', note: 'Publish and inbox' },
];

const FEATURES = [
  {
    id: 'composer',
    badge: 'Publishing Engine',
    title: 'Universal Multi-Network Composer',
    desc: 'Craft posts once and automatically adapt aspect ratios, character limits, hashtags, and first-comment triggers for Meta, YouTube, LinkedIn, X, and TikTok simultaneously.',
    icon: '⚡',
  },
  {
    id: 'scheduler',
    badge: 'Zero Collision',
    title: 'Timezone Precision Scheduler',
    desc: 'Atomic distributed lock engine ensures zero double-posting, automated rate-limit backoff, and graceful recovery across all timezones.',
    icon: '⏱️',
  },
  {
    id: 'inbox',
    badge: 'Real-Time Sync',
    title: 'Unified Social Inbox',
    desc: 'Centralize direct messages, mentions, and comments across all brands into a single high-speed triaging workspace with canned macros and team assignments.',
    icon: '💬',
  },
  {
    id: 'ai',
    badge: 'AI Intelligence',
    title: 'AI Copywriter & Virality Studio',
    desc: 'Rewrite captions and suggest hashtags when an AI provider is configured. Empty stays empty when keys are missing.',
    icon: '✨',
  },
  {
    id: 'governance',
    badge: 'Enterprise Security',
    title: 'Multi-Tier RBAC & Approval Workflows',
    desc: 'Granular permissions, strict multi-stage draft review pipelines, audit logging, and workspace isolation for agencies and enterprise marketing orgs.',
    icon: '🛡️',
  },
];

export default function Page() {
  const { status, isInitialized, logout } = useAuthStore();
  const [billingCycle, setBillingCycle] = React.useState<'monthly' | 'yearly'>('yearly');

  const isAuthenticated = isInitialized && status === 'authenticated';

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-50 selection:bg-indigo-500 selection:text-white font-sans overflow-x-hidden relative">
      {/* Background Ambient Glows */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 h-[500px] w-[800px] rounded-full bg-gradient-to-tr from-indigo-600/25 via-purple-600/20 to-pink-600/15 blur-[120px]" />
        <div className="absolute top-[800px] -left-40 h-[450px] w-[450px] rounded-full bg-blue-600/15 blur-[140px]" />
        <div className="absolute top-[1600px] -right-40 h-[500px] w-[500px] rounded-full bg-indigo-600/15 blur-[140px]" />
      </div>

      {/* Floating Modern Header */}
      <header className="sticky top-4 z-50 w-full max-w-6xl mx-auto px-4 sm:px-6">
        <div className="rounded-2xl border border-white/10 bg-slate-900/75 px-5 py-3.5 backdrop-blur-xl shadow-2xl flex justify-between items-center transition">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 font-black text-white shadow-lg shadow-indigo-500/25 group-hover:scale-105 transition transform">
              V
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-black tracking-tight text-white">{'Voxera'}</span>
              <span className="rounded-full bg-indigo-500/10 border border-indigo-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-400">
                <T k="ui.page.saas" />
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300">
            <a href="#features" className="hover:text-white transition"><T k="ui.page.features" /></a>
            <a href="#preview" className="hover:text-white transition"><T k="ui.page.liveStudio" /></a>
            <a href="#platforms" className="hover:text-white transition"><T k="ui.page.platforms" /></a>
            <a href="#pricing" className="hover:text-white transition"><T k="ui.page.pricing" /></a>
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            {isAuthenticated ? (
              <>
                <Link href="/home">
                  <Button variant="default" size="sm" className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-lg shadow-indigo-500/25 rounded-xl">
                    <T k="ui.page.dashboardRarr" />
                  </Button>
                </Link>
                <Button variant="ghost" size="sm" onClick={() => logout()} className="text-slate-400 hover:text-white">
                  <T k="ui.page.signOut" />
                </Button>
              </>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white text-xs">
                    <T k="ui.page.signIn" />
                  </Button>
                </Link>
                <Link href="/register">
                  <Button variant="default" size="sm" className="bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-semibold shadow-lg shadow-indigo-500/25 rounded-xl text-xs">
                    <T k="ui.page.getStartedFree" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 text-center max-w-6xl mx-auto pt-16 pb-20 relative z-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 text-xs font-semibold text-indigo-300 mb-8 shadow-sm backdrop-blur-md">
          <span className="flex h-2 w-2 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
          </span>
          <T k="ui.page.nextGenSocialMediaEngine" />
        </div>

        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-white max-w-4xl mb-8 leading-[1.1]">
          <T k="ui.page.orchestrateSocialGrowth" />{' '}<br />
          <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            <T k="ui.page.withEnterprisePrecision" />
          </span>
        </h1>

        <p className="text-base sm:text-xl text-slate-400 max-w-2xl mb-10 leading-relaxed font-normal">
          <T k="ui.page.theAllInOneCommand" />
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 mb-16">
          {isAuthenticated ? (
            <Link href="/home">
              <Button size="lg" className="h-12 px-8 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-xl shadow-indigo-600/30 text-sm">
                <T k="ui.page.openYourCommandCenterRarr" />
              </Button>
            </Link>
          ) : (
            <>
              <Link href="/register">
                <Button size="lg" className="h-12 px-8 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 hover:opacity-95 text-white font-bold shadow-xl shadow-indigo-500/30 text-sm transition transform hover:-translate-y-0.5">
                  <T k="ui.page.startFree14DayTrial" />
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" size="lg" className="h-12 px-7 rounded-xl border-white/10 bg-slate-900/60 hover:bg-slate-800 text-slate-200 text-sm font-semibold backdrop-blur-md">
                  <T k="ui.page.signIn" />
                </Button>
              </Link>
            </>
          )}
        </div>

        <div id="preview" className="w-full max-w-5xl rounded-3xl border border-white/10 bg-slate-900/80 p-6 sm:p-8 backdrop-blur-2xl shadow-2xl shadow-indigo-950/50 text-left mb-24">
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-300"><T k="ui.page.theDesk" /></p>
          <h2 className="mt-2 text-xl font-bold text-white sm:text-2xl"><T k="ui.page.composeScheduleAndEngageFrom" /></h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            <T k="ui.page.signInToWriteA" />
          </p>
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
              <h3 className="text-sm font-bold text-white"><T k="section.publish" /></h3>
              <p className="mt-1 text-xs text-slate-400"><T k="ui.page.draftScheduleQueueAndHistory" /></p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
              <h3 className="text-sm font-bold text-white"><T k="section.engage" /></h3>
              <p className="mt-1 text-xs text-slate-400"><T k="ui.page.inboxApprovalsAndListeningFrom" /></p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
              <h3 className="text-sm font-bold text-white"><T k="ui.page.govern" /></h3>
              <p className="mt-1 text-xs text-slate-400"><T k="ui.page.teamRolesBillingAndEnterprise" /></p>
            </div>
          </div>
        </div>

        {/* Supported Networks Section */}
        <div id="platforms" className="w-full mb-24">
          <div className="text-center mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-400 block mb-2">
              <T k="ui.page.omnichannelReach" />
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              <T k="ui.page.nativeIntegrationsWith14Networks" />
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 sm:gap-4">
            {SUPPORTED_NETWORKS.map((net) => (
              <div
                key={net.name}
                className={`rounded-2xl border ${net.border} bg-gradient-to-br ${net.color} p-4 text-left transition hover:scale-102 hover:border-white/30`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xl">{net.icon}</span>
                </div>
                <h4 className={`text-sm font-bold ${net.text}`}>{net.name}</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">{net.note}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Feature Highlights Showcase */}
        <div id="features" className="w-full mb-24">
          <div className="text-center mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-400 block mb-2">
              <T k="ui.page.coreCapabilities" />
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold text-white">
              <T k="ui.page.engineeredForSpeedScalePrecision" />
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
            {FEATURES.map((feat) => (
              <div
                key={feat.id}
                className="rounded-3xl border border-white/10 bg-slate-900/60 p-6 backdrop-blur-xl transition hover:border-indigo-500/40 hover:bg-slate-900/90 group"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-2xl mb-4 group-hover:scale-110 transition transform">
                  {feat.icon}
                </div>
                <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-400">
                  {feat.badge}
                </span>
                <h3 className="text-base font-bold text-white mt-2 mb-1.5">
                  <T k={feat.title} />
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="w-full rounded-3xl border border-white/10 bg-gradient-to-r from-indigo-950/40 via-purple-950/40 to-slate-950/40 p-8 sm:p-12 mb-24">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
            <div>
              <div className="text-2xl sm:text-3xl font-black text-white">14 networks</div>
              <p className="text-xs text-slate-400 font-semibold mt-1"><T k="ui.page.theStudiosTheDeskActually" /></p>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-black text-indigo-400"><T k="ui.page.oneWorkspace" /></div>
              <p className="text-xs text-slate-400 font-semibold mt-1"><T k="ui.page.composeCalendarInboxApprovals" /></p>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-black text-purple-400"><T k="ui.page.realDataOnly" /></div>
              <p className="text-xs text-slate-400 font-semibold mt-1"><T k="ui.page.whatYouTypeOrA" /></p>
            </div>
          </div>
        </div>

        {/* Pricing Section */}
        <div id="pricing" className="w-full mb-20 text-center">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-400 block mb-2">
            <T k="ui.page.transparentPricing" />
          </span>
          <h2 className="text-2xl sm:text-4xl font-bold text-white mb-6">
            <T k="ui.page.simpleScalablePlansForEvery" />
          </h2>

          <div className="inline-flex items-center rounded-full border border-white/10 bg-slate-900/80 p-1 mb-10">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                billingCycle === 'monthly' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400'
              }`}
            >
              <T k="ui.settingsBilling.monthly" />
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('yearly')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 ${
                billingCycle === 'yearly' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400'
              }`}
            >
              <span><T k="ui.settingsBilling.annual" /></span>
              <span className="rounded-full bg-emerald-500/20 text-emerald-400 px-1.5 py-0.2 text-[9px]"><T k="common.save" />{' '}{LANDING_YEARLY_SAVINGS}%</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 text-left max-w-6xl mx-auto">
            {LANDING_PLANS.map((plan) => {
              const highlighted = plan.slug === 'pro';
              const monthly = billingCycle === 'yearly' ? plan.priceYearly / 12 : plan.priceMonthly;
              return (
                <div
                  key={plan.slug}
                  className={
                    highlighted
                      ? 'rounded-3xl border-2 border-indigo-500 bg-gradient-to-b from-slate-900 via-indigo-950/40 to-slate-900 p-6 flex flex-col justify-between relative shadow-2xl shadow-indigo-950/60'
                      : 'rounded-3xl border border-white/10 bg-slate-900/50 p-6 flex flex-col justify-between'
                  }
                >
                  {highlighted && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-indigo-500 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-white shadow-md">
                      <T k="ui.page.mostPopular" />
                    </div>
                  )}
                  <div>
                    <h4 className="text-base font-bold text-white">{plan.name}</h4>
                    <p className={`text-xs mt-1 ${highlighted ? 'text-indigo-300' : 'text-slate-400'}`}>{LANDING_PLAN_TAGLINES[plan.slug]}</p>
                    <div className="mt-4 mb-6">
                      <span className="text-3xl font-black text-white">
                        {plan.currencySymbol}
                        {Math.round(monthly).toLocaleString('en-US')}
                      </span>
                      <span className="text-xs text-slate-400"> / month</span>
                      {billingCycle === 'yearly' && plan.priceYearly > 0 && (
                        <p className="text-[11px] text-slate-500 mt-1">
                          <T k="ui.page.billed" />{' '}{plan.formattedYearly} yearly
                        </p>
                      )}
                    </div>
                    <ul className={`space-y-2.5 text-xs ${highlighted ? 'text-slate-200' : 'text-slate-300'}`}>
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-center gap-2">
                          ✓ {feature}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link href="/register" className="mt-8">
                    <Button
                      variant={highlighted ? 'default' : 'outline'}
                      className={
                        highlighted
                          ? 'w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-500/30'
                          : 'w-full rounded-xl border-white/10 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold'
                      }
                    >
                      {plan.slug === 'enterprise' ? 'Contact Sales' : plan.slug === 'free' ? 'Start free' : 'Get started'}
                    </Button>
                  </Link>
                </div>
              );
            })}
          </div>
        </div>

        {/* Final Call to Action */}
        <div className="w-full rounded-3xl border border-indigo-500/30 bg-gradient-to-r from-indigo-900/40 via-purple-900/30 to-pink-900/40 p-8 sm:p-14 text-center relative overflow-hidden">
          <div className="relative z-10 max-w-2xl mx-auto space-y-6">
            <h3 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
              <T k="ui.page.readyToUpgradeYourSocial" />
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              <T k="ui.page.joinLeadingMarketingTeamsAnd" />
            </p>
            <div className="pt-2">
              <Link href="/register">
                <Button size="lg" className="h-12 px-8 rounded-xl bg-white text-slate-950 hover:bg-slate-100 font-bold shadow-2xl text-sm">
                  <T k="ui.page.getStartedForFreeRarr" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </main>

      {/* Modern Footer */}
      <footer className="w-full border-t border-white/10 bg-slate-950 py-10 px-6 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-600 text-white font-black text-[10px]">
              V
            </div>
            <span className="font-bold text-slate-300">{'Voxera'}</span>
            <span>&copy; {new Date().getFullYear()} Voxera SaaS. All rights reserved.</span>
          </div>
          <nav className="flex items-center gap-5">
            <Link href="/privacy" className="text-slate-400 hover:text-white"><T k="ui.pinterest.privacy" /></Link>
            <Link href="/terms" className="text-slate-400 hover:text-white"><T k="ui.layout.terms" /></Link>
            <Link href="/data-deletion" className="text-slate-400 hover:text-white"><T k="ui.layout.dataDeletion" /></Link>
            <Link href="/login" className="text-slate-400 font-medium hover:text-white">
              <T k="auth.signIn" />
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
