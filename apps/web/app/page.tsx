'use client';

import * as React from 'react';
import Link from 'next/link';
import { Button } from '@voxera/ui';
import { ThemeToggle } from '../components/layout/theme-toggle';
import { useAuthStore } from '../lib/auth/auth-store';

const SUPPORTED_NETWORKS = [
  { name: 'YouTube', color: 'from-red-500/20 to-red-600/10', border: 'border-red-500/30', text: 'text-red-500', icon: '▶' },
  { name: 'Instagram', color: 'from-pink-500/20 to-purple-600/10', border: 'border-pink-500/30', text: 'text-pink-500', icon: '📸' },
  { name: 'Facebook', color: 'from-blue-600/20 to-blue-700/10', border: 'border-blue-500/30', text: 'text-blue-500', icon: '👥' },
  { name: 'Threads', color: 'from-slate-700/20 to-slate-900/10', border: 'border-slate-500/30', text: 'text-slate-300', icon: '🧵' },
  { name: 'LinkedIn', color: 'from-sky-600/20 to-blue-600/10', border: 'border-sky-500/30', text: 'text-sky-400', icon: '💼' },
  { name: 'X / Twitter', color: 'from-slate-800/20 to-black/10', border: 'border-slate-600/30', text: 'text-slate-200', icon: '𝕏' },
  { name: 'TikTok', color: 'from-cyan-500/20 to-pink-500/10', border: 'border-cyan-500/30', text: 'text-cyan-400', icon: '🎵' },
  { name: 'Pinterest', color: 'from-red-600/20 to-rose-600/10', border: 'border-rose-500/30', text: 'text-rose-400', icon: '📌' },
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
    desc: 'Generate high-converting captions, analyze optimal posting times, and refine brand tone across humor, authority, and engagement with 1 click.',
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
  const { status, isInitialized, bootstrap, logout } = useAuthStore();
  const [activePlatformPreview, setActivePlatformPreview] = React.useState('Instagram');
  const [mockContent, setMockContent] = React.useState('Excited to announce our major product update! 🚀 Real-time analytics, AI generation, and multi-network publishing are now live.');
  const [billingCycle, setBillingCycle] = React.useState<'monthly' | 'yearly'>('yearly');

  React.useEffect(() => {
    if (!isInitialized) {
      bootstrap();
    }
  }, [isInitialized, bootstrap]);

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
              <span className="text-lg font-black tracking-tight text-white">Voxera</span>
              <span className="rounded-full bg-indigo-500/10 border border-indigo-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-400">
                SaaS
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300">
            <a href="#features" className="hover:text-white transition">Features</a>
            <a href="#preview" className="hover:text-white transition">Live Studio</a>
            <a href="#platforms" className="hover:text-white transition">Platforms</a>
            <a href="#pricing" className="hover:text-white transition">Pricing</a>
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            {isAuthenticated ? (
              <>
                <Link href="/home">
                  <Button variant="default" size="sm" className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-lg shadow-indigo-500/25 rounded-xl">
                    Dashboard &rarr;
                  </Button>
                </Link>
                <Button variant="ghost" size="sm" onClick={() => logout()} className="text-slate-400 hover:text-white">
                  Sign Out
                </Button>
              </>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white text-xs">
                    Sign In
                  </Button>
                </Link>
                <Link href="/register">
                  <Button variant="default" size="sm" className="bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-semibold shadow-lg shadow-indigo-500/25 rounded-xl text-xs">
                    Get Started Free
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
          Next-Gen Social Media Engine for Modern Brands
        </div>

        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-white max-w-4xl mb-8 leading-[1.1]">
          Orchestrate Social Growth <br />
          <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            With Enterprise Precision
          </span>
        </h1>

        <p className="text-base sm:text-xl text-slate-400 max-w-2xl mb-10 leading-relaxed font-normal">
          The all-in-one command center for multi-platform publishing, timezone-aware scheduling, AI virality optimization, and unified team collaboration.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 mb-16">
          {isAuthenticated ? (
            <Link href="/home">
              <Button size="lg" className="h-12 px-8 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-xl shadow-indigo-600/30 text-sm">
                Open Your Command Center &rarr;
              </Button>
            </Link>
          ) : (
            <>
              <Link href="/register">
                <Button size="lg" className="h-12 px-8 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 hover:opacity-95 text-white font-bold shadow-xl shadow-indigo-500/30 text-sm transition transform hover:-translate-y-0.5">
                  Start Free 14-Day Trial &rarr;
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" size="lg" className="h-12 px-7 rounded-xl border-white/10 bg-slate-900/60 hover:bg-slate-800 text-slate-200 text-sm font-semibold backdrop-blur-md">
                  View Demo Studio
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Live Interactive Studio Mockup */}
        <div id="preview" className="w-full max-w-5xl rounded-3xl border border-white/10 bg-slate-900/80 p-3 sm:p-6 backdrop-blur-2xl shadow-2xl shadow-indigo-950/50 text-left mb-24 relative group">
          <div className="absolute -top-3 left-6 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-white shadow-md">
            Interactive Studio Preview
          </div>

          <div className="flex flex-col lg:flex-row gap-6">
            {/* Left Composer Pane */}
            <div className="flex-1 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-rose-500/80" />
                  <span className="h-3 w-3 rounded-full bg-amber-500/80" />
                  <span className="h-3 w-3 rounded-full bg-emerald-500/80" />
                  <span className="ml-2 text-xs font-bold text-slate-400">Omnichannel Studio</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {['Instagram', 'YouTube', 'X', 'LinkedIn'].map((net) => (
                    <button
                      key={net}
                      type="button"
                      onClick={() => setActivePlatformPreview(net)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                        activePlatformPreview === net
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-slate-800/80 text-slate-400 hover:text-white'
                      }`}
                    >
                      {net}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1.5">Post Content</label>
                <textarea
                  value={mockContent}
                  onChange={(e) => setMockContent(e.target.value)}
                  rows={4}
                  className="w-full rounded-xl border border-white/10 bg-slate-950/70 p-3.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/60 transition resize-none"
                  placeholder="What's happening?"
                />
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-indigo-500/10 text-indigo-400 px-2 py-0.5 text-[11px] font-semibold">
                    ✨ AI Tone: Engaging
                  </span>
                  <span className="text-[11px]">Media: 1 Image Attached</span>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {mockContent.length} / 2,200 chars
                </span>
              </div>
            </div>

            {/* Right Live Social Feed Preview */}
            <div className="w-full lg:w-80 rounded-2xl border border-white/10 bg-slate-950/80 p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-white/10 text-xs">
                  <span className="font-bold text-slate-300 flex items-center gap-1.5">
                    <span>📱</span> {activePlatformPreview} Feed Preview
                  </span>
                  <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded-full">
                    Live
                  </span>
                </div>

                <div className="mt-3.5 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-xs font-bold text-white">
                      VO
                    </div>
                    <div>
                      <h5 className="text-xs font-bold text-white">Voxera Official</h5>
                      <p className="text-[10px] text-slate-400">Just now • 🌍 Public</p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-200 leading-relaxed line-clamp-3">
                    {mockContent}
                  </p>

                  <div className="h-32 rounded-xl bg-gradient-to-tr from-slate-900 via-indigo-950 to-slate-900 border border-white/10 flex items-center justify-center text-slate-500 text-xs font-medium">
                    <span>🎨 Attached Media Asset</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                <span>❤️ 1.4k Likes</span>
                <span>💬 128 Comments</span>
                <span>🔄 49 Shares</span>
              </div>
            </div>
          </div>
        </div>

        {/* Supported Networks Section */}
        <div id="platforms" className="w-full mb-24">
          <div className="text-center mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-400 block mb-2">
              Omnichannel Reach
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Native Integrations with 8 Major Platforms
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {SUPPORTED_NETWORKS.map((net) => (
              <div
                key={net.name}
                className={`rounded-2xl border ${net.border} bg-gradient-to-br ${net.color} p-4 text-left transition hover:scale-102 hover:border-white/30`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xl">{net.icon}</span>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-200">
                    Active API
                  </span>
                </div>
                <h4 className={`text-sm font-bold ${net.text}`}>{net.name}</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">Posts, Reels & Analytics</p>
              </div>
            ))}
          </div>
        </div>

        {/* Feature Highlights Showcase */}
        <div id="features" className="w-full mb-24">
          <div className="text-center mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-400 block mb-2">
              Core Capabilities
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold text-white">
              Engineered for Speed, Scale & Precision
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
                  {feat.title}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Social Proof / Metrics */}
        <div className="w-full rounded-3xl border border-white/10 bg-gradient-to-r from-indigo-950/40 via-purple-950/40 to-slate-950/40 p-8 sm:p-12 mb-24">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            <div>
              <div className="text-3xl sm:text-5xl font-black text-white">99.99%</div>
              <p className="text-xs text-slate-400 font-semibold mt-1">Publishing Uptime SLA</p>
            </div>
            <div>
              <div className="text-3xl sm:text-5xl font-black text-indigo-400">8 Networks</div>
              <p className="text-xs text-slate-400 font-semibold mt-1">Unified Under One Hub</p>
            </div>
            <div>
              <div className="text-3xl sm:text-5xl font-black text-purple-400">&lt;50ms</div>
              <p className="text-xs text-slate-400 font-semibold mt-1">Atomic Lock Scheduling</p>
            </div>
            <div>
              <div className="text-3xl sm:text-5xl font-black text-pink-400">0 Loss</div>
              <p className="text-xs text-slate-400 font-semibold mt-1">Transactional Outbox</p>
            </div>
          </div>
        </div>

        {/* Pricing Section */}
        <div id="pricing" className="w-full mb-20 text-center">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-400 block mb-2">
            Transparent Pricing
          </span>
          <h2 className="text-2xl sm:text-4xl font-bold text-white mb-6">
            Simple, Scalable Plans for Every Team
          </h2>

          <div className="inline-flex items-center rounded-full border border-white/10 bg-slate-900/80 p-1 mb-10">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                billingCycle === 'monthly' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('yearly')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 ${
                billingCycle === 'yearly' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400'
              }`}
            >
              <span>Annual</span>
              <span className="rounded-full bg-emerald-500/20 text-emerald-400 px-1.5 py-0.2 text-[9px]">Save 20%</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left max-w-5xl mx-auto">
            {/* Starter Tier */}
            <div className="rounded-3xl border border-white/10 bg-slate-900/50 p-6 flex flex-col justify-between">
              <div>
                <h4 className="text-base font-bold text-white">Starter</h4>
                <p className="text-xs text-slate-400 mt-1">For creators & solo operators</p>
                <div className="mt-4 mb-6">
                  <span className="text-3xl font-black text-white">{billingCycle === 'yearly' ? '$29' : '$35'}</span>
                  <span className="text-xs text-slate-400"> / month</span>
                </div>
                <ul className="space-y-2.5 text-xs text-slate-300">
                  <li className="flex items-center gap-2">✓ 5 Connected Channels</li>
                  <li className="flex items-center gap-2">✓ Unlimited Scheduling</li>
                  <li className="flex items-center gap-2">✓ AI Caption Generator</li>
                  <li className="flex items-center gap-2">✓ Basic Analytics</li>
                </ul>
              </div>
              <Link href="/register" className="mt-8">
                <Button variant="outline" className="w-full rounded-xl border-white/10 bg-slate-800 hover:bg-slate-700 text-xs font-semibold">
                  Get Started
                </Button>
              </Link>
            </div>

            {/* Pro Tier (Highlighted) */}
            <div className="rounded-3xl border-2 border-indigo-500 bg-gradient-to-b from-slate-900 via-indigo-950/40 to-slate-900 p-6 flex flex-col justify-between relative shadow-2xl shadow-indigo-950/60">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-indigo-500 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-white shadow-md">
                Most Popular
              </div>
              <div>
                <h4 className="text-base font-bold text-white">Professional</h4>
                <p className="text-xs text-indigo-300 mt-1">For growing marketing teams</p>
                <div className="mt-4 mb-6">
                  <span className="text-3xl font-black text-white">{billingCycle === 'yearly' ? '$79' : '$99'}</span>
                  <span className="text-xs text-slate-400"> / month</span>
                </div>
                <ul className="space-y-2.5 text-xs text-slate-200">
                  <li className="flex items-center gap-2">✓ 15 Connected Channels</li>
                  <li className="flex items-center gap-2">✓ Unified Social Inbox & DMs</li>
                  <li className="flex items-center gap-2">✓ Multi-Tier Approval Workflows</li>
                  <li className="flex items-center gap-2">✓ Advanced Real-Time Analytics</li>
                  <li className="flex items-center gap-2">✓ 5 Team Workspaces</li>
                </ul>
              </div>
              <Link href="/register" className="mt-8">
                <Button variant="default" className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-500/30">
                  Start Pro Trial
                </Button>
              </Link>
            </div>

            {/* Enterprise Tier */}
            <div className="rounded-3xl border border-white/10 bg-slate-900/50 p-6 flex flex-col justify-between">
              <div>
                <h4 className="text-base font-bold text-white">Enterprise</h4>
                <p className="text-xs text-slate-400 mt-1">For global brands & agencies</p>
                <div className="mt-4 mb-6">
                  <span className="text-3xl font-black text-white">{billingCycle === 'yearly' ? '$199' : '$249'}</span>
                  <span className="text-xs text-slate-400"> / month</span>
                </div>
                <ul className="space-y-2.5 text-xs text-slate-300">
                  <li className="flex items-center gap-2">✓ Unlimited Connected Channels</li>
                  <li className="flex items-center gap-2">✓ SAML SSO & SCIM Directory Sync</li>
                  <li className="flex items-center gap-2">✓ Custom Roles & Compliance Logs</li>
                  <li className="flex items-center gap-2">✓ Dedicated Account Manager</li>
                  <li className="flex items-center gap-2">✓ 99.99% Guaranteed SLA</li>
                </ul>
              </div>
              <Link href="/register" className="mt-8">
                <Button variant="outline" className="w-full rounded-xl border-white/10 bg-slate-800 hover:bg-slate-700 text-xs font-semibold">
                  Contact Sales
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Final Call to Action */}
        <div className="w-full rounded-3xl border border-indigo-500/30 bg-gradient-to-r from-indigo-900/40 via-purple-900/30 to-pink-900/40 p-8 sm:p-14 text-center relative overflow-hidden">
          <div className="relative z-10 max-w-2xl mx-auto space-y-6">
            <h3 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
              Ready to Upgrade Your Social Media Stack?
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Join leading marketing teams and scale your audience with enterprise precision.
            </p>
            <div className="pt-2">
              <Link href="/register">
                <Button size="lg" className="h-12 px-8 rounded-xl bg-white text-slate-950 hover:bg-slate-100 font-bold shadow-2xl text-sm">
                  Get Started for Free &rarr;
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
            <span className="font-bold text-slate-300">Voxera</span>
            <span>&copy; {new Date().getFullYear()} Voxera SaaS. All rights reserved.</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-slate-400 font-medium">All Systems Operational</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
