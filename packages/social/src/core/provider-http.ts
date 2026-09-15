import type { ErrorCategory, PublishResult } from './publishing.types';

export function publishFailure(
  code: string,
  message: string,
  category: ErrorCategory,
  rawError?: unknown
): PublishResult {
  return {
    success: false,
    providerPublicationId: null,
    providerPublicationUrl: null,
    error: { code, message, category, rawError },
  };
}

export function categorizeHttpStatus(status: number): ErrorCategory {
  if (status === 401 || status === 403) return 'credential';
  if (status === 429) return 'rate_limited';
  if (status >= 400 && status < 500) return 'provider_rejected';
  return 'transient';
}

export async function readJson(response: Response): Promise<any> {
  return response.json().catch(() => ({}));
}
