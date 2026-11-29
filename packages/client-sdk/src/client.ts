import { ITokenStorage, MemoryTokenStorage } from './storage';

const LOGIN_PATH = '/api/v1/auth/login';
const LOGOUT_PATH = '/api/v1/auth/logout';
const REFRESH_PATH = '/api/v1/auth/refresh';
const NO_RETRY_PATHS = [LOGIN_PATH, LOGOUT_PATH, REFRESH_PATH];

/** Asks the API to return the rotated refresh token in the body (no cookie jar here). */
const REFRESH_TOKEN_TRANSPORT_HEADER = 'X-Refresh-Token-Transport';

function isAuthEndpoint(endpoint: string): boolean {
  const path = (endpoint.startsWith('/') ? endpoint : `/${endpoint}`).split('?')[0];
  return NO_RETRY_PATHS.includes(path);
}

export interface VoxeraClientConfig {
  baseUrl: string;
  storage?: ITokenStorage;
  apiKey?: string;
  onUnauthorized?: () => void;
}

/** API failure with the HTTP status and the API's error code (e.g. `plan_feature`). */
export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export class VoxeraClient {
  private readonly baseUrl: string;
  private readonly storage: ITokenStorage;
  private readonly apiKey?: string;
  private readonly onUnauthorized?: () => void;
  private refreshInFlight: Promise<boolean> | null = null;

  constructor(config: VoxeraClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.storage = config.storage || new MemoryTokenStorage();
    this.apiKey = config.apiKey;
    this.onUnauthorized = config.onUnauthorized;
  }

  private async getHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };

    if (this.apiKey) {
      headers['X-API-Key'] = this.apiKey;
    } else {
      const token = await this.storage.getAccessToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    const tenant = this.storage.getTenantContext
      ? await this.storage.getTenantContext()
      : null;
    if (tenant?.orgId) {
      headers['X-Organization-Id'] = tenant.orgId;
    }
    if (tenant?.workspaceId) {
      headers['X-Workspace-Id'] = tenant.workspaceId;
    }

    return headers;
  }

  private buildUrl(endpoint: string): string {
    return `${this.baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
  }

  private async send(endpoint: string, options: RequestInit): Promise<Response> {
    const baseHeaders = await this.getHeaders();
    return fetch(this.buildUrl(endpoint), {
      ...options,
      headers: {
        ...baseHeaders,
        ...(options.headers || {}),
      },
    });
  }

  private static async parse<T>(response: Response): Promise<T> {
    // Empty bodies (204, or proxies returning HTML) must not crash the caller.
    const json = (await response.json().catch(() => ({}))) as any;
    if (!response.ok) {
      const msg = json.error?.message || json.message || `Request failed (${response.status})`;
      throw new ApiRequestError(msg, response.status, json.error?.code, json.error?.details);
    }
    return json.data !== undefined ? json.data : json;
  }

  /**
   * Exchanges the stored refresh token for a new access token (and rotated
   * refresh token). Concurrent callers share a single in-flight request.
   * Resolves to true when new tokens were stored.
   */
  private refreshTokens(): Promise<boolean> {
    if (!this.refreshInFlight) {
      this.refreshInFlight = this.doRefresh().finally(() => {
        this.refreshInFlight = null;
      });
    }
    return this.refreshInFlight;
  }

  private async doRefresh(): Promise<boolean> {
    // API-key clients authenticate per request and have no session to refresh.
    if (this.apiKey || !this.storage.getRefreshToken) return false;
    const refreshToken = await this.storage.getRefreshToken();
    if (!refreshToken) return false;

    try {
      const response = await fetch(this.buildUrl(REFRESH_PATH), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [REFRESH_TOKEN_TRANSPORT_HEADER]: 'body',
        },
        body: JSON.stringify({ refreshToken }),
      });
      if (!response.ok) return false;
      const data = await VoxeraClient.parse<{ accessToken?: string; refreshToken?: string }>(response);
      if (!data.accessToken) return false;
      await this.storage.setAccessToken(data.accessToken);
      if (data.refreshToken && this.storage.setRefreshToken) {
        await this.storage.setRefreshToken(data.refreshToken);
      }
      return true;
    } catch {
      return false;
    }
  }

  public async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    let response = await this.send(endpoint, options);

    if (response.status === 401 && !isAuthEndpoint(endpoint)) {
      if (await this.refreshTokens()) {
        response = await this.send(endpoint, options);
      }
      if (response.status === 401) {
        this.onUnauthorized?.();
      }
    }

    return VoxeraClient.parse<T>(response);
  }

  // --- Auth APIs ---
  public async login(email: string, password: string): Promise<{ accessToken: string; refreshToken?: string; user: any }> {
    const data = await this.request<{ accessToken: string; refreshToken?: string; user: any }>(LOGIN_PATH, {
      method: 'POST',
      headers: { [REFRESH_TOKEN_TRANSPORT_HEADER]: 'body' },
      body: JSON.stringify({ email, password }),
    });
    await this.storage.setAccessToken(data.accessToken);
    if (this.storage.setRefreshToken && data.refreshToken) {
      await this.storage.setRefreshToken(data.refreshToken);
    }
    return data;
  }

  public async logout(): Promise<void> {
    try {
      await this.request(LOGOUT_PATH, { method: 'POST' });
    } catch {
      // Ignore
    } finally {
      await this.storage.clear();
    }
  }

  // --- Organization & Workspace APIs ---
  public async getOrganizations(): Promise<any[]> {
    return this.request<any[]>('/api/v1/organizations');
  }

  public async getWorkspaces(): Promise<any[]> {
    return this.request<any[]>('/api/v1/workspaces');
  }

  // --- Content & Fast Composer APIs ---
  public async createContentItem(params: {
    text: string;
    mediaUrls?: string[];
    labels?: string[];
    tags?: string[];
  }): Promise<any> {
    return this.request<any>('/api/v1/content', {
      method: 'POST',
      body: JSON.stringify({
        content: {
          text: params.text,
          mediaIds: params.mediaUrls || [],
        },
        labels: params.labels || [],
        tags: params.tags || [],
      }),
    });
  }

  public async schedulePublication(contentItemId: string, params: {
    socialProviderAccountId: string;
    scheduledAt: string;
  }): Promise<any> {
    return this.request<any>(`/api/v1/content/${contentItemId}/publications`, {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  public async getQueue(): Promise<any[]> {
    return this.request<any[]>('/api/v1/publications?status=scheduled');
  }

  // --- Emergency Kill Switch API ---
  public async emergencyPauseAll(): Promise<{ success: boolean; pausedCount: number }> {
    return this.request<{ success: boolean; pausedCount: number }>('/api/v1/publications/emergency-pause', {
      method: 'POST',
    });
  }

  public async resumeAll(): Promise<{ success: boolean; resumedCount: number }> {
    return this.request<{ success: boolean; resumedCount: number }>('/api/v1/publications/resume-all', {
      method: 'POST',
    });
  }

  // --- Approvals APIs ---
  public async getPendingApprovals(): Promise<any[]> {
    return this.request<any[]>('/api/v1/approval-requests?status=pending');
  }

  public async decideApproval(requestId: string, decision: 'approved' | 'rejected' | 'changes_requested', comment?: string): Promise<any> {
    return this.request<any>(`/api/v1/approval-requests/${requestId}/decide`, {
      method: 'POST',
      body: JSON.stringify({ decision, comment }),
    });
  }

  // --- Community Inbox APIs ---
  public async getInboxConversations(): Promise<any[]> {
    return this.request<any[]>('/api/v1/inbox/conversations');
  }

  public async replyToConversation(conversationId: string, message: string): Promise<any> {
    return this.request<any>(`/api/v1/inbox/conversations/${conversationId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  }
}
