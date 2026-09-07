'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '../../lib/auth/auth-store';
import { useTenantStore } from '../../lib/tenant/tenant-store';
import { authApi } from '../../lib/api/auth';
import { socialApi } from '../../lib/api/social';
import { organizationsApi } from '../../lib/api/organizations';
import { workspacesApi } from '../../lib/api/workspaces';
import { Button, Input, Spinner } from '@voxera/ui';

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

const CHANNELS = [
  { id: 'youtube', name: 'YouTube', color: 'text-red-500 bg-red-50 dark:bg-red-950/40' },
  { id: 'meta', name: 'Meta / Instagram', color: 'text-pink-500 bg-pink-50 dark:bg-pink-950/40' },
  { id: 'linkedin', name: 'LinkedIn', color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/40' },
  { id: 'x', name: 'X (Twitter)', color: 'text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800' },
  { id: 'tiktok', name: 'TikTok', color: 'text-cyan-500 bg-cyan-50 dark:bg-cyan-950/40' },
  { id: 'pinterest', name: 'Pinterest', color: 'text-red-600 bg-red-50 dark:bg-red-950/40' },
  { id: 'threads', name: 'Threads', color: 'text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800' },
];

const COMMON_TIMEZONES = [
  { label: 'UTC (Coordinated Universal Time)', value: 'UTC' },
  { label: 'Asia/Kolkata (IST +5:30)', value: 'Asia/Kolkata' },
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

export default function OnboardingPage() {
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
  const [timezone, setTimezone] = React.useState<string>('UTC');

  // Connected accounts for Step 3
  const [connectedAccounts, setConnectedAccounts] = React.useState<any[]>([]);
  const [connectingProvider, setConnectingProvider] = React.useState<string | null>(null);

  // Initialize data from current user and browser
  React.useEffect(() => {
    if (isInitialized && status === 'unauthenticated') {
      router.push('/login');
      return;
    }

    if (user) {
      if (user.onboardingStep && user.onboardingStep >= 1 && user.onboardingStep <= 4) {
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

      const defaultOrgName = activeOrganization?.name || `${user.firstName || 'My'}'s Brand`;
      setOrgName(defaultOrgName);

      try {
        const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (detectedTz) setTimezone(detectedTz);
      } catch {
        setTimezone('UTC');
      }
    }
  }, [user, isInitialized, status, activeOrganization, router]);

  // Load connected accounts if on step 3
  React.useEffect(() => {
    if (status === 'authenticated') {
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
      alert(err?.message || 'Failed to save details. Moving to next step.');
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
      alert(err?.message || 'Failed to save workspace settings.');
      setCurrentStep(3);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConnectProvider = async (provider: string) => {
    try {
      setConnectingProvider(provider);
      const res = await socialApi.initiateConnect(provider);
      if (res?.authorizationUrl) {
        window.location.href = res.authorizationUrl;
      } else {
        throw new Error('No authorization URL returned');
      }
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err?.message || `Failed to initiate ${provider} OAuth`);
      setConnectingProvider(null);
    }
  };

  const handleStep3Submit = async () => {
    setIsSubmitting(true);
    try {
      const res = await authApi.updateOnboarding({ step: 4 });
      if (res?.user) setUser(res.user);
      setCurrentStep(4);
    } catch {
      setCurrentStep(4);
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
      <div className="flex h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  const stepsList = [
    { num: 1, name: 'Role & Goals' },
    { num: 2, name: 'Brand & Workspace' },
    { num: 3, name: 'Connect Channels' },
    { num: 4, name: 'Launchpad' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-primary-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-primary-950/20 text-slate-900 dark:text-slate-100 flex flex-col justify-between">
      {/* Top Navigation */}
      <header className="w-full border-b border-slate-200/80 bg-white/70 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/70 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-primary-600 to-indigo-500 flex items-center justify-center text-white font-black text-lg shadow-md shadow-primary-500/20">
              V
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">
                Voxera
              </span>
              <span className="hidden sm:inline-block ml-2 text-xs font-semibold px-2 py-0.5 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                Setup Wizard
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSkip}
              disabled={isSubmitting}
              className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              Skip Setup →
            </Button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col justify-center">
        {/* Multi-step progress header */}
        <div className="mb-8 sm:mb-10">
          <div className="flex items-center justify-between mb-4">
            {stepsList.map((step, idx) => {
              const isPassed = currentStep > step.num;
              const isCurrent = currentStep === step.num;
              return (
                <div key={step.num} className="flex items-center flex-1 last:flex-none">
                  <div className="flex items-center gap-2 sm:gap-3">
                    <div
                      className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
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
                      className={`hidden sm:inline-block text-xs font-semibold transition-colors ${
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
                      className={`flex-1 mx-2 sm:mx-4 h-1 rounded-full transition-all duration-500 ${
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

        {/* STEP 1: Role & Goals */}
        {currentStep === 1 && (
          <div className="bg-white/90 dark:bg-slate-900/90 rounded-3xl border border-slate-200/90 dark:border-slate-800/90 p-6 sm:p-10 shadow-xl shadow-slate-200/40 dark:shadow-none backdrop-blur-sm">
            <div className="mb-6 text-center sm:text-left">
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                Tell us about how you manage social media
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                We will tailor your workspace, AI templates, and publishing presets to your workflow.
              </p>
            </div>

            <form onSubmit={handleStep1Submit} className="space-y-8">
              {/* Persona Cards */}
              <div className="space-y-3">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Which best describes you?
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
                                {role.title}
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
                  What are your main goals with Voxera? (Select all that apply)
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
                  Skip for now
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
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                Configure your Brand & Default Workspace
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Workspaces isolate social channels, media libraries, team approvals, and publishing schedules.
              </p>
            </div>

            <form onSubmit={handleStep2Submit} className="space-y-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                    Brand / Organization Name
                  </label>
                  <Input
                    type="text"
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="e.g. Acme Media or Alex Studio"
                    className="w-full text-base font-semibold"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    This is your overarching entity for billing, memberships, and analytics.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                    Workspace Name
                  </label>
                  <Input
                    type="text"
                    required
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    placeholder="e.g. General or Main Channels"
                    className="w-full text-base font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                    Primary Timezone for Scheduling
                  </label>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-xs focus:border-primary-500 focus:outline-hidden focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Your scheduled posts and calendar slots will synchronize to this timezone.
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
                  {isSubmitting ? <Spinner size="sm" /> : 'Continue to Channels →'}
                </Button>
              </div>
            </form>
          </div>
        )}

        {/* STEP 3: Connect Social Channels */}
        {currentStep === 3 && (
          <div className="bg-white/90 dark:bg-slate-900/90 rounded-3xl border border-slate-200/90 dark:border-slate-800/90 p-6 sm:p-10 shadow-xl shadow-slate-200/40 dark:shadow-none backdrop-blur-sm">
            <div className="mb-6 text-center sm:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-xs font-bold mb-2">
                <span>⚡ Live OAuth Ready</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                Connect your Social Accounts
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Link your active YouTube channel or social profiles to schedule posts and collect metrics.
              </p>
            </div>

            {/* Channels Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-8">
              {CHANNELS.map((ch) => {
                const connectedAcc = connectedAccounts.find(
                  (a) => a.provider?.toLowerCase() === ch.id.toLowerCase()
                );
                const isConnected = Boolean(connectedAcc);
                const isYouTube = ch.id === 'youtube';

                return (
                  <div
                    key={ch.id}
                    className={`p-4 rounded-2xl border transition-all flex items-center justify-between ${
                      isConnected
                        ? 'border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`h-10 w-10 rounded-xl flex items-center justify-center font-black ${ch.color}`}>
                        {ch.name.charAt(0)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                            {ch.name}
                          </h4>
                          {isYouTube && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {isConnected
                            ? connectedAcc.displayName || `@${connectedAcc.username}` || 'Connected'
                            : isYouTube
                            ? 'Ready for instant 1-click connect'
                            : 'Connect via OAuth'}
                        </p>
                      </div>
                    </div>

                    <div>
                      {isConnected ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300 text-xs font-bold">
                          <span>✓</span> Connected
                        </span>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={connectingProvider === ch.id}
                          onClick={() => handleConnectProvider(ch.id)}
                          className="font-bold text-xs shadow-xs"
                        >
                          {connectingProvider === ch.id ? (
                            <Spinner size="xs" />
                          ) : (
                            'Connect +'
                          )}
                        </Button>
                      )}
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
                onClick={() => setCurrentStep(2)}
                disabled={isSubmitting}
                className="text-xs"
              >
                ← Back
              </Button>
              <Button
                type="button"
                variant="default"
                onClick={handleStep3Submit}
                disabled={isSubmitting}
                className="px-6 font-bold shadow-md shadow-primary-500/20"
              >
                {isSubmitting ? <Spinner size="sm" /> : 'Continue to Launchpad →'}
              </Button>
            </div>
          </div>
        )}

        {/* STEP 4: AI Launchpad & Final Celebration */}
        {currentStep === 4 && (
          <div className="bg-white/90 dark:bg-slate-900/90 rounded-3xl border border-slate-200/90 dark:border-slate-800/90 p-6 sm:p-10 shadow-xl shadow-slate-200/40 dark:shadow-none backdrop-blur-sm text-center sm:text-left">
            <div className="mb-8">
              <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-500 text-white text-2xl shadow-lg shadow-orange-500/30 mb-4">
                🚀
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                You are all set to grow with Voxera!
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Your brand workspace is ready. Choose your starting point below or jump directly to your main command center.
              </p>
            </div>

            {/* Launchpad Option Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
              <div
                onClick={() => handleFinalLaunch('/app/compose?ai=true')}
                className="p-5 rounded-2xl border-2 border-primary-200 dark:border-primary-900/50 bg-primary-50/50 dark:bg-primary-950/30 hover:border-primary-500 transition-all cursor-pointer flex flex-col justify-between group text-left"
              >
                <div>
                  <div className="h-10 w-10 rounded-xl bg-primary-500 text-white flex items-center justify-center text-lg mb-3 shadow-md shadow-primary-500/30 group-hover:scale-105 transition-transform">
                    🪄
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400">
                    Draft First Post with AI
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Generate engaging captions, hashtags & media ideas tailored to your channels in seconds.
                  </p>
                </div>
                <div className="mt-4 text-xs font-bold text-primary-600 dark:text-primary-400 flex items-center gap-1">
                  Start with AI →
                </div>
              </div>

              <div
                onClick={() => handleFinalLaunch('/app/calendar')}
                className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 hover:border-slate-300 dark:hover:border-slate-700 transition-all cursor-pointer flex flex-col justify-between group text-left"
              >
                <div>
                  <div className="h-10 w-10 rounded-xl bg-blue-500 text-white flex items-center justify-center text-lg mb-3 shadow-md shadow-blue-500/30 group-hover:scale-105 transition-transform">
                    📅
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Publishing Calendar
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    View interactive weekly and monthly schedule grids to organize your upcoming pipeline.
                  </p>
                </div>
                <div className="mt-4 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  Open Calendar →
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
                    Dashboard Overview
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Track unified analytics, real-time activity timelines, and getting-started milestones.
                  </p>
                </div>
                <div className="mt-4 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  Go to Home →
                </div>
              </div>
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
