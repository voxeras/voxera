export interface Overview {
  customers: { total: number; newLast30Days: number; byPlan: Record<string, number>; byStatus: Record<string, number> };
  tickets: { byStatus: Record<string, number>; assignedToMe: number };
  leads: { byStage: Record<string, { count: number; valueMonthly: number }> };
  staff: Array<{ id: string; name: string; email: string; roles: string[] }>;
}

export interface Paged<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; pages: number };
}

export const STATUS_TONE: Record<string, 'green' | 'amber' | 'red' | 'slate' | 'indigo'> = {
  active: 'green',
  trialing: 'indigo',
  past_due: 'amber',
  canceled: 'slate',
  open: 'red',
  pending: 'amber',
  resolved: 'green',
};
