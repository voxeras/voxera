'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  billingApi,
  type SubscriptionInfo,
  type UsageMetrics,
  type PlanInfo,
} from '../api/billing';

export function useBilling(country: string = 'US', currency?: string) {
  const queryClient = useQueryClient();

  const subscriptionQuery = useQuery<SubscriptionInfo>({
    queryKey: ['billing', 'subscription'],
    queryFn: () => billingApi.getSubscription(),
  });

  const usageQuery = useQuery<UsageMetrics>({
    queryKey: ['billing', 'usage'],
    queryFn: () => billingApi.getUsage(),
  });

  const plansQuery = useQuery<PlanInfo[]>({
    queryKey: ['billing', 'plans', country, currency],
    queryFn: async () => {
      const catalog = await billingApi.getPlans(country, currency);
      return catalog.plans;
    },
  });

  const checkoutMutation = useMutation({
    mutationFn: (params: {
      priceId?: string;
      planSlug?: string;
      gateway?: 'stripe' | 'razorpay' | 'paypal' | 'auto';
      currency?: string;
      countryCode?: string;
      billingInterval?: 'monthly' | 'yearly';
      successUrl?: string;
      cancelUrl?: string;
    }) => billingApi.createCheckoutSession(params),
    onSuccess: (data) => {
      if (data.url && typeof window !== 'undefined') {
        window.location.href = data.url;
      }
    },
  });

  const portalMutation = useMutation({
    mutationFn: (returnUrl?: string) => billingApi.createPortalSession(returnUrl),
    onSuccess: (data) => {
      if (data.url && typeof window !== 'undefined') {
        window.location.href = data.url;
      }
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => billingApi.cancelSubscription(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing'] });
    },
  });

  const resumeMutation = useMutation({
    mutationFn: () => billingApi.resumeSubscription(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing'] });
    },
  });

  return {
    subscription: subscriptionQuery.data,
    isLoadingSubscription: subscriptionQuery.isLoading,
    usage: usageQuery.data,
    isLoadingUsage: usageQuery.isLoading,
    plans: plansQuery.data ?? [],
    isLoadingPlans: plansQuery.isLoading,
    startCheckout: checkoutMutation.mutate,
    isCheckingOut: checkoutMutation.isPending,
    openPortal: portalMutation.mutate,
    isOpeningPortal: portalMutation.isPending,
    cancelSubscription: cancelMutation.mutate,
    isCanceling: cancelMutation.isPending,
    resumeSubscription: resumeMutation.mutate,
    isResuming: resumeMutation.isPending,
  };
}
