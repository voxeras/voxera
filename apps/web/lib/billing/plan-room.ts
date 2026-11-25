import { useUsageMetrics } from '../query/hooks/use-billing';

export function usePlanRoom() {
  const query = useUsageMetrics();
  const usage = query.data;
  const full = {
    workspaces: Boolean(usage && usage.workspacesUsed >= usage.workspacesLimit),
    members: Boolean(usage && usage.membersUsed >= usage.membersLimit),
    socialAccounts: Boolean(usage && usage.socialAccountsUsed >= usage.socialAccountsLimit),
    storage: Boolean(usage && usage.storageUsedMb >= usage.storageLimitMb),
  };
  const over = {
    workspaces: Boolean(usage && usage.workspacesUsed > usage.workspacesLimit),
    members: Boolean(usage && usage.membersUsed > usage.membersLimit),
    socialAccounts: Boolean(usage && usage.socialAccountsUsed > usage.socialAccountsLimit),
    storage: Boolean(usage && usage.storageUsedMb > usage.storageLimitMb),
    aiCredits: Boolean(usage && usage.aiCreditsUsed > usage.aiCreditsLimit),
  };
  return { ...query, full, over };
}
