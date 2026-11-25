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

export class ProviderRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'ProviderRequestError';
  }
}

export async function providerRequest(url: string, accessToken: string, init?: RequestInit): Promise<any> {
  const headers = new Headers(init?.headers);
  if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('json')) {
    const text = await res.text();
    if (!res.ok) throw new ProviderRequestError(text || res.statusText, res.status);
    return { raw: text };
  }
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      data.error?.message ||
      data.error?.error_user_msg ||
      data.message ||
      data.error_description ||
      data.detail ||
      res.statusText;
    throw new ProviderRequestError(typeof message === 'string' ? message : res.statusText, res.status, data);
  }
  return data;
}
