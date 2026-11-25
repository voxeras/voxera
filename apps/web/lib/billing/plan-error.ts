import { ApiClientError } from '../api/errors';

export function planUpgradeMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError && (err.code === 'plan_limit' || err.code === 'plan_feature')) {
    return err.message;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
