/** Freshdesk API v2 (API-key auth: Basic "{apiKey}:X"). */
export interface FreshdeskCredentials {
  domain: string; // "acme" for acme.freshdesk.com
  apiKey: string;
}

export class FreshdeskError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

/** Freshdesk stores status as a number. */
export const FRESHDESK_STATUS: Record<number, string> = { 2: 'open', 3: 'pending', 4: 'resolved', 5: 'closed' };
export const FRESHDESK_RESOLVED = 4;

export function parseFreshdeskCredentials(secret: string): FreshdeskCredentials {
  const parsed = JSON.parse(secret) as Partial<FreshdeskCredentials>;
  if (!parsed.domain || !parsed.apiKey) throw new Error('Freshdesk connection is incomplete');
  return parsed as FreshdeskCredentials;
}

export function normalizeFreshdeskDomain(input: string) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\.freshdesk\.com.*$/, '');
}

export class FreshdeskClient {
  constructor(private readonly creds: FreshdeskCredentials, private readonly fetchImpl: typeof fetch = fetch) {}

  private get base() {
    return `https://${this.creds.domain}.freshdesk.com/api/v2`;
  }

  ticketUrl(id: number | string) {
    return `https://${this.creds.domain}.freshdesk.com/a/tickets/${id}`;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const auth = Buffer.from(`${this.creds.apiKey}:X`).toString('base64');
    const res = await this.fetchImpl(`${this.base}${path}`, {
      ...init,
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
      signal: AbortSignal.timeout(15_000),
    });
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      const detail = Array.isArray(body?.errors)
        ? body.errors.map((e: { field?: string; message?: string }) => [e.field, e.message].filter(Boolean).join(': ')).join('; ')
        : body?.description || body?.message || `HTTP ${res.status}`;
      throw new FreshdeskError(res.status, res.status === 401 ? 'Freshdesk rejected the API key.' : `Freshdesk: ${detail}`);
    }
    return body as T;
  }

  /** Confirms the key belongs to an agent. */
  async verify() {
    const me = await this.request<{ id: number; contact?: { name?: string } }>('/agents/me');
    if (!me?.id) throw new FreshdeskError(403, 'Use the API key of a Freshdesk agent.');
    return me;
  }

  /**
   * Freshdesk needs some way to identify the requester. Social customers often have no email,
   * so fall back to a stable external id built from the conversation.
   */
  async createTicket(input: { subject: string; description: string; name: string; email?: string; externalRequesterId: string; tags: string[]; priority?: number }) {
    return this.request<{ id: number; status: number }>('/tickets', {
      method: 'POST',
      body: JSON.stringify({
        subject: input.subject,
        description: input.description.replace(/\n/g, '<br>'),
        name: input.name,
        ...(input.email ? { email: input.email } : { unique_external_id: input.externalRequesterId }),
        tags: input.tags,
        status: 2,
        priority: input.priority ?? 1,
        source: 7, // "Chat"
      }),
    });
  }

  async getTicket(id: number | string) {
    return this.request<{ id: number; status: number; updated_at: string }>(`/tickets/${id}`);
  }

  async setStatus(id: number | string, status: number) {
    return this.request<{ id: number; status: number }>(`/tickets/${id}`, { method: 'PUT', body: JSON.stringify({ status }) });
  }

  async addNote(id: number | string, body: string) {
    return this.request<{ id: number }>(`/tickets/${id}/notes`, { method: 'POST', body: JSON.stringify({ body, private: true }) });
  }
}
