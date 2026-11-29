import type { PlanSlug } from './geo-pricing';

/**
 * Support tiers and their response targets, per plan. These are the numbers the Enterprise SLA
 * promises; ops tickets get their due times from here when they are opened. Hours are
 * calendar hours (support covers every day for Business and Enterprise).
 */
export type SupportPriority = 'low' | 'normal' | 'high' | 'urgent';
export type SupportTierId = 'community' | 'standard' | 'priority' | 'premium';

export interface SupportTier {
  id: SupportTierId;
  name: string;
  /** Lower number = served first when queues are sorted. */
  rank: number;
  /** Priority a ticket starts with when staff don't pick one. */
  defaultPriority: SupportPriority;
  /** Hours to the first reply to the customer, by priority. */
  firstResponseHours: Record<SupportPriority, number>;
  /** Hours to resolution, by priority. */
  resolutionHours: Record<SupportPriority, number>;
  /** Share of tickets that must meet both targets in a month (the SLA report's pass mark). */
  targetPercent: number;
}

export const SUPPORT_TIERS: Record<SupportTierId, SupportTier> = {
  premium: {
    id: 'premium',
    name: 'Premium',
    rank: 0,
    defaultPriority: 'high',
    firstResponseHours: { urgent: 1, high: 4, normal: 8, low: 24 },
    resolutionHours: { urgent: 8, high: 24, normal: 72, low: 120 },
    targetPercent: 95,
  },
  priority: {
    id: 'priority',
    name: 'Priority',
    rank: 1,
    defaultPriority: 'normal',
    firstResponseHours: { urgent: 4, high: 8, normal: 12, low: 24 },
    resolutionHours: { urgent: 24, high: 48, normal: 96, low: 168 },
    targetPercent: 90,
  },
  standard: {
    id: 'standard',
    name: 'Standard',
    rank: 2,
    defaultPriority: 'normal',
    firstResponseHours: { urgent: 8, high: 24, normal: 24, low: 48 },
    resolutionHours: { urgent: 48, high: 96, normal: 120, low: 240 },
    targetPercent: 85,
  },
  community: {
    id: 'community',
    name: 'Community',
    rank: 3,
    defaultPriority: 'low',
    firstResponseHours: { urgent: 24, high: 48, normal: 72, low: 72 },
    resolutionHours: { urgent: 120, high: 240, normal: 336, low: 336 },
    targetPercent: 80,
  },
};

export const PLAN_SUPPORT_TIER: Record<PlanSlug, SupportTierId> = {
  free: 'community',
  pro: 'standard',
  business: 'priority',
  enterprise: 'premium',
};

const HOUR = 3_600_000;

/** When the first reply and the resolution are due for a ticket opened at `openedAt`. */
export function supportDueDates(tier: SupportTierId, priority: SupportPriority, openedAt: Date) {
  const t = SUPPORT_TIERS[tier];
  return {
    firstResponseDueAt: new Date(openedAt.getTime() + t.firstResponseHours[priority] * HOUR),
    resolutionDueAt: new Date(openedAt.getTime() + t.resolutionHours[priority] * HOUR),
  };
}
