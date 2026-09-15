import { ApiClientError, type ApiErrorPayload } from './errors';

export interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined | null>;
  skipAuth?: boolean;
  skipTenantContext?: boolean;
  _retry?: boolean;
}

export interface ApiResponseWrapper<T> {
  success: boolean;
  data: T;
  meta?: Record<string, unknown>;
}

class ApiClient {
  private baseUrl: string;
  private getAccessTokenFn: (() => string | null) | null = null;
  private setAccessTokenFn: ((token: string | null) => void) | null = null;
  private getRefreshTokenFn: (() => string | null) | null = null;
  private setTokensFn: ((accessToken: string | null, refreshToken?: string | null) => void) | null = null;
  private getTenantContextFn: (() => { organizationId?: string | null; workspaceId?: string | null }) | null = null;
  private onUnauthorizedFn: (() => void) | null = null;

  // 401 Refresh Mutex Queue
  private isRefreshing = false;
  private refreshSubscribers: Array<(token: string | null) => void> = [];

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
  }

  public configure(config: {
    baseUrl?: string;
    getAccessToken?: () => string | null;
    setAccessToken?: (token: string | null) => void;
    getRefreshToken?: () => string | null;
    setTokens?: (accessToken: string | null, refreshToken?: string | null) => void;
    getTenantContext?: () => { organizationId?: string | null; workspaceId?: string | null };
    onUnauthorized?: () => void;
  }) {
    if (config.baseUrl) this.baseUrl = config.baseUrl;
    if (config.getAccessToken) this.getAccessTokenFn = config.getAccessToken;
    if (config.setAccessToken) this.setAccessTokenFn = config.setAccessToken;
    if (config.getRefreshToken) this.getRefreshTokenFn = config.getRefreshToken;
    if (config.setTokens) this.setTokensFn = config.setTokens;
    if (config.getTenantContext) this.getTenantContextFn = config.getTenantContext;
    if (config.onUnauthorized) this.onUnauthorizedFn = config.onUnauthorized;
  }

  private onTokenRefreshed(token: string | null) {
    this.refreshSubscribers.forEach((cb) => cb(token));
    this.refreshSubscribers = [];
  }

  private addRefreshSubscriber(cb: (token: string | null) => void) {
    this.refreshSubscribers.push(cb);
  }

  public async refreshAccessToken(): Promise<string | null> {
    try {
      const refreshToken = this.getRefreshTokenFn?.();
      const response = await fetch(`${this.baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include', // Includes HTTP-only refresh token cookie if supported
        body: JSON.stringify(refreshToken ? { refreshToken } : {}),
      });

      if (!response.ok) {
        throw new Error('Refresh token invalid or expired');
      }

      const json = await response.json();
      const newAccessToken = json.data?.accessToken || json.accessToken;
      const newRefreshToken = json.data?.refreshToken || json.refreshToken;

      if (this.setTokensFn) {
        this.setTokensFn(newAccessToken || null, newRefreshToken || null);
      } else if (newAccessToken && this.setAccessTokenFn) {
        this.setAccessTokenFn(newAccessToken);
      }

      return newAccessToken || null;
    } catch (err) {
      if (this.setTokensFn) {
        this.setTokensFn(null, null);
      } else if (this.setAccessTokenFn) {
        this.setAccessTokenFn(null);
      }
      this.onUnauthorizedFn?.();
      return null;
    }
  }

  public async request<T = unknown>(
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = new URL(path.startsWith('http') ? path : `${this.baseUrl}${path}`);

    // Query parameters serialization
    if (options.params) {
      Object.entries(options.params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          url.searchParams.append(k, String(v));
        }
      });
    }

    const headers = new Headers(options.headers || {});
    if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }

    // Request ID injection
    if (!headers.has('x-request-id')) {
      const randomId = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `req_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      headers.set('x-request-id', randomId);
    }

    // Auth header injection — with proactive refresh if token is about to expire (BUG-009 FIX)
    if (!options.skipAuth && this.getAccessTokenFn) {
      let token = this.getAccessTokenFn();

      // Proactively refresh if token will expire within 60 seconds
      if (token && !options._retry && path !== '/api/v1/auth/refresh' && path !== '/api/v1/auth/login') {
        try {
          const parts = token.split('.');
          if (parts.length === 3) {
            const payload = JSON.parse(
              typeof Buffer !== 'undefined'
                ? Buffer.from(parts[1], 'base64').toString('utf8')
                : atob(parts[1])
            );
            const expiresIn = payload.exp * 1000 - Date.now();
            if (expiresIn < 60000 && expiresIn > 0 && !this.isRefreshing) {
              // Token expires in < 60s — refresh proactively
              this.isRefreshing = true;
              const refreshed = await this.refreshAccessToken();
              this.isRefreshing = false;
              this.onTokenRefreshed(refreshed);
              if (refreshed) token = refreshed;
            }
          }
        } catch {
          // Ignore parse errors — the reactive 401 handler will catch it
        }
      }

      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }

    // Tenant context headers injection
    if (!options.skipTenantContext && this.getTenantContextFn) {
      const { organizationId, workspaceId } = this.getTenantContextFn();
      if (organizationId) headers.set('x-organization-id', organizationId);
      if (workspaceId) headers.set('x-workspace-id', workspaceId);
    }

    const fetchOptions: RequestInit = {
      ...options,
      headers,
      credentials: 'include', // Always send HTTP-only cookies
    };

    let response: Response;
    try {
      response = await fetch(url.toString(), fetchOptions);
    } catch (networkError: any) {
      throw new ApiClientError(0, {
        code: 'NETWORK_ERROR',
        message: networkError.message || 'Unable to connect to the server. Please check your internet connection.',
      });
    }

    // 401 Unauthorized handling with concurrency-safe refresh queue
    if (response.status === 401 && !options._retry && !options.skipAuth && path !== '/api/v1/auth/refresh' && path !== '/api/v1/auth/login') {
      if (!this.isRefreshing) {
        this.isRefreshing = true;
        const newToken = await this.refreshAccessToken();
        this.isRefreshing = false;
        this.onTokenRefreshed(newToken);

        if (newToken) {
          return this.request<T>(path, { ...options, _retry: true });
        } else {
          throw new ApiClientError(401, {
            code: 'UNAUTHORIZED',
            message: 'Session expired. Please sign in again.',
          });
        }
      } else {
        // Wait for active refresh to complete
        return new Promise<T>((resolve, reject) => {
          this.addRefreshSubscriber((newToken) => {
            if (newToken) {
              resolve(this.request<T>(path, { ...options, _retry: true }));
            } else {
              reject(
                new ApiClientError(401, {
                  code: 'UNAUTHORIZED',
                  message: 'Session expired. Please sign in again.',
                })
              );
            }
          });
        });
      }
    }

    // Handle 204 No Content
    if (response.status === 204) {
      return null as unknown as T;
    }

    let json: any = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        json = await response.json();
      } catch {
        json = null;
      }
    }

    if (!response.ok) {
      const errorPayload: ApiErrorPayload = json?.error || {
        code: `HTTP_${response.status}`,
        message: json?.message || response.statusText || 'An unexpected error occurred',
        details: json?.details,
        requestId: response.headers.get('x-request-id') || undefined,
      };
      throw new ApiClientError(response.status, errorPayload);
    }

    // Return data property if standard ApiResponseWrapper, otherwise return whole payload
    if (json && typeof json === 'object' && 'success' in json && 'data' in json) {
      return json.data as T;
    }

    return json as T;
  }

  public get<T = unknown>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  public post<T = unknown>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    const isFormData = body instanceof FormData;
    return this.request<T>(path, {
      ...options,
      method: 'POST',
      body: isFormData ? (body as any) : body ? JSON.stringify(body) : undefined,
    });
  }

  public patch<T = unknown>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, {
      ...options,
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  public put<T = unknown>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  public delete<T = unknown>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();
