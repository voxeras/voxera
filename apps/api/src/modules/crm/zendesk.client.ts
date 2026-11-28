/** Zendesk Support API (API-token auth: "{email}/token:{token}"). */
export interface ZendeskCredentials {
  subdomain: string;
  email: string;
  token: string;
}

export class ZendeskError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export function parseZendeskCredentials(secret: string): ZendeskCredentials {
  const parsed = JSON.parse(secret) as Partial<ZendeskCredentials>;
  if (!parsed.subdomain || !parsed.email || !parsed.token) throw new Error('Zendesk connection is incomplete');
  return parsed as ZendeskCredentials;
}

export class ZendeskClient {
  constructor(private readonly creds: ZendeskCredentials, private readonly fetchImpl: typeof fetch = fetch) {}

  private get base() {
    return `https://${this.creds.subdomain}.zendesk.com/api/v2`;
  }

  ticketUrl(id: number | string) {
    return `https://${this.creds.subdomain}.zendesk.com/agent/tickets/${id}`;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const auth = Buffer.from(`${this.creds.email}/token:${this.creds.token}`).toString('base64');
    const res = await this.fetchImpl(`${this.base}${path}`, {
      ...init,
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
      signal: AbortSignal.timeout(15_000),
    });
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      const detail = body?.error?.message || body?.error || body?.description || `HTTP ${res.status}`;
      throw new ZendeskError(res.status, res.status === 401 ? 'Zendesk rejected the email or API token.' : `Zendesk: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`);
    }
    return body as T;
  }

  /** Confirms the token works and belongs to an agent or admin (end users can't create tickets for others). */
  async verify() {
    const { user } = await this.request<{ user: { id: number; role: string; name: string } }>('/users/me.json');
    if (!user?.id || user.role === 'end-user') throw new ZendeskError(403, 'Use the email and API token of a Zendesk agent or admin.');
    return user;
  }

  async createTicket(input: { subject: string; body: string; requesterName: string; requesterEmail?: string; tags: string[]; externalId: string; priority?: string }) {
    const { ticket } = await this.request<{ ticket: { id: number; status: string } }>('/tickets.json', {
      method: 'POST',
      body: JSON.stringify({
        ticket: {
          subject: input.subject,
          comment: { body: input.body, public: false },
          requester: input.requesterEmail ? { name: input.requesterName, email: input.requesterEmail } : undefined,
          tags: input.tags,
          external_id: input.externalId,
          priority: input.priority,
        },
      }),
    });
    return ticket;
  }

  async getTicket(id: number | string) {
    const { ticket } = await this.request<{ ticket: { id: number; status: string; subject: string; updated_at: string; assignee_id: number | null } }>(`/tickets/${id}.json`);
    return ticket;
  }
}
