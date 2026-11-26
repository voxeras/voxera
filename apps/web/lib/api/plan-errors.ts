import { ApiClientError } from './errors';

/** True when the API refused a request because the plan doesn't include the feature. */
export function isPlanFeatureError(error: unknown): boolean {
  return error instanceof ApiClientError && error.statusCode === 403 && (error.code === 'plan_feature' || error.code === 'plan_limit');
}
