import crypto from 'crypto';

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

  /** Solve or update a ticket, with an optional private comment. */
  async updateTicket(id: number | string, input: { status?: string; privateComment?: string }) {
    const { ticket } = await this.request<{ ticket: { id: number; status: string } }>(`/tickets/${id}.json`, {
      method: 'PUT',
      body: JSON.stringify({
        ticket: { ...(input.status ? { status: input.status } : {}), ...(input.privateComment ? { comment: { body: input.privateComment, public: false } } : {}) },
      }),
    });
    return ticket;
  }

  /**
   * Two-way sync: a webhook pointing at Voxera, and a trigger that calls it when a Voxera ticket
   * (tagged "voxera") changes status or gets a public reply. Returns what we must keep to verify
   * and later remove them.
   */
  async setupSync(endpoint: string) {
    const { webhook } = await this.request<{ webhook: { id: string } }>('/webhooks', {
      method: 'POST',
      body: JSON.stringify({
        webhook: { name: 'Voxera ticket sync', endpoint, http_method: 'POST', request_format: 'json', status: 'active', subscriptions: ['conditional_ticket_events'] },
      }),
    });
    const { signing_secret } = await this.request<{ signing_secret: { secret: string } }>(`/webhooks/${webhook.id}/signing_secret`);
    const { trigger } = await this.request<{ trigger: { id: number } }>('/triggers.json', {
      method: 'POST',
      body: JSON.stringify({
        trigger: {
          title: 'Voxera: sync ticket changes',
          conditions: {
            all: [
              { field: 'update_type', operator: 'is', value: 'Change' },
              { field: 'current_tags', operator: 'includes', value: 'voxera' },
            ],
            any: [
              { field: 'status', operator: 'changed' },
              { field: 'comment_is_public', operator: 'is', value: 'true' },
            ],
          },
          actions: [{ field: 'notification_webhook', value: [webhook.id, ZENDESK_SYNC_BODY] }],
        },
      }),
    });
    return { webhookId: webhook.id, triggerId: trigger.id, signingSecret: signing_secret.secret };
  }

  async removeSync(webhookId?: string, triggerId?: number) {
    if (triggerId) await this.request(`/triggers/${triggerId}.json`, { method: 'DELETE' }).catch(() => undefined);
    if (webhookId) await this.request(`/webhooks/${webhookId}`, { method: 'DELETE' }).catch(() => undefined);
  }
}

/** The JSON Zendesk sends us. Zendesk escapes placeholders for JSON bodies. */
export const ZENDESK_SYNC_BODY = JSON.stringify({
  ticket_id: '{{ticket.id}}',
  external_id: '{{ticket.external_id}}',
  status: '{{ticket.status}}',
  comment: '{{ticket.latest_public_comment}}',
});

/** Zendesk signs base64(HMAC-SHA256(secret, timestamp + body)). */
export function verifyZendeskSignature(secret: string, timestamp: string | undefined, rawBody: Buffer | string | undefined, signature: string | undefined) {
  if (!secret || !timestamp || !signature || rawBody == null) return false;
  const expected = crypto.createHmac('sha256', secret).update(timestamp + rawBody.toString()).digest('base64');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
