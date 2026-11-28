/** Salesforce REST API with OAuth refresh-token rotation. */
export interface SalesforceTokens {
  accessToken: string;
  refreshToken: string;
  instanceUrl: string;
}

export const SALESFORCE_API_VERSION = 'v60.0';

export class SalesforceError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export interface SalesforceOAuthConfig {
  clientId: string;
  clientSecret: string;
  loginUrl: string;
  redirectUri: string;
}

export function salesforceAuthorizeUrl(cfg: SalesforceOAuthConfig, state: string) {
  const q = new URLSearchParams({ response_type: 'code', client_id: cfg.clientId, redirect_uri: cfg.redirectUri, scope: 'api refresh_token', state, prompt: 'login consent' });
  return `${cfg.loginUrl.replace(/\/$/, '')}/services/oauth2/authorize?${q}`;
}

export async function salesforceExchangeCode(cfg: SalesforceOAuthConfig, code: string, fetchImpl: typeof fetch = fetch): Promise<SalesforceTokens> {
  const res = await fetchImpl(`${cfg.loginUrl.replace(/\/$/, '')}/services/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: cfg.clientId, client_secret: cfg.clientSecret, redirect_uri: cfg.redirectUri }),
  });
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token || !body.refresh_token) {
    throw new SalesforceError(res.status, body.error_description || 'Salesforce sign-in failed');
  }
  return { accessToken: body.access_token, refreshToken: body.refresh_token, instanceUrl: body.instance_url };
}

export class SalesforceClient {
  constructor(
    private tokens: SalesforceTokens,
    private readonly cfg: SalesforceOAuthConfig,
    /** Called with new tokens after a refresh so the caller can store them. */
    private readonly onRefresh: (tokens: SalesforceTokens) => Promise<void>,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  recordUrl(id: string) {
    return `${this.tokens.instanceUrl}/${id}`;
  }

  private async refresh() {
    const res = await this.fetchImpl(`${this.cfg.loginUrl.replace(/\/$/, '')}/services/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: this.tokens.refreshToken, client_id: this.cfg.clientId, client_secret: this.cfg.clientSecret }),
    });
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok || !body.access_token) throw new SalesforceError(401, 'Salesforce access was revoked. Reconnect Salesforce in Integrations.');
    this.tokens = { ...this.tokens, accessToken: body.access_token, instanceUrl: body.instance_url || this.tokens.instanceUrl };
    await this.onRefresh(this.tokens);
  }

  private async request<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
    const res = await this.fetchImpl(`${this.tokens.instanceUrl}/services/data/${SALESFORCE_API_VERSION}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${this.tokens.accessToken}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 401 && !retried) {
      await this.refresh();
      return this.request<T>(path, init, true);
    }
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message = Array.isArray(body) ? body.map((e: any) => e.message).join('; ') : body?.message || `HTTP ${res.status}`;
      throw new SalesforceError(res.status, `Salesforce: ${message}`);
    }
    return body as T;
  }

  async createLead(input: { lastName: string; firstName?: string; company: string; email?: string; description: string; leadSource: string }) {
    const result = await this.request<{ id: string; success: boolean }>('/sobjects/Lead', {
      method: 'POST',
      body: JSON.stringify({
        LastName: input.lastName,
        FirstName: input.firstName,
        Company: input.company,
        Email: input.email,
        Description: input.description.slice(0, 32000),
        LeadSource: input.leadSource,
      }),
    });
    return result.id;
  }

  async logActivity(input: { whoId: string; subject: string; description: string }) {
    const result = await this.request<{ id: string }>('/sobjects/Task', {
      method: 'POST',
      body: JSON.stringify({
        WhoId: input.whoId,
        Subject: input.subject.slice(0, 255),
        Description: input.description.slice(0, 32000),
        Status: 'Completed',
        Priority: 'Normal',
        ActivityDate: new Date().toISOString().slice(0, 10),
      }),
    });
    return result.id;
  }
}
