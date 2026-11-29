/**
 * HubSpot CRM v3 with a private app token. Needs the scopes crm.objects.contacts.read/write and
 * crm.objects.deals.read/write. Notes created here show on the contact's and deal's timeline.
 */
export class HubSpotError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

// HubSpot-defined association type ids.
export const HUBSPOT_ASSOC = { dealToContact: 3, noteToContact: 202, noteToDeal: 214 } as const;

const assoc = (id: string, typeId: number) => ({ to: { id }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: typeId }] });

export class HubSpotClient {
  constructor(private readonly token: string, private readonly fetchImpl: typeof fetch = fetch) {}

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await this.fetchImpl(`https://api.hubapi.com${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
      signal: AbortSignal.timeout(15_000),
    });
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) throw new HubSpotError(401, 'HubSpot rejected the private app token.');
      if (res.status === 403) throw new HubSpotError(403, 'The HubSpot private app is missing a scope. It needs contacts and deals read and write.');
      throw new HubSpotError(res.status, `HubSpot: ${body?.message || `HTTP ${res.status}`}`);
    }
    return body as T;
  }

  async portalId() {
    const info = await this.request<{ portalId: number }>('/account-info/v3/details');
    return info.portalId;
  }

  recordUrl(portalId: number | string, objectType: 'contact' | 'deal', id: string) {
    return `https://app.hubspot.com/contacts/${portalId}/record/${objectType === 'deal' ? '0-3' : '0-1'}/${id}`;
  }

  /** Finds the contact by email, or creates one. */
  async findOrCreateContact(input: { email?: string; firstName?: string; lastName?: string }) {
    if (input.email) {
      const found = await this.request<{ results: Array<{ id: string }> }>('/crm/v3/objects/contacts/search', {
        method: 'POST',
        body: JSON.stringify({ filterGroups: [{ filters: [{ propertyName: 'email', operator: 'EQ', value: input.email }] }], limit: 1 }),
      });
      if (found.results?.[0]?.id) return found.results[0].id;
    }
    const created = await this.request<{ id: string }>('/crm/v3/objects/contacts', {
      method: 'POST',
      body: JSON.stringify({ properties: { email: input.email, firstname: input.firstName, lastname: input.lastName } }),
    });
    return created.id;
  }

  async createDeal(input: { name: string; contactId: string; description: string; amount?: number; pipeline?: string; stage?: string }) {
    const deal = await this.request<{ id: string }>('/crm/v3/objects/deals', {
      method: 'POST',
      body: JSON.stringify({
        properties: {
          dealname: input.name,
          pipeline: input.pipeline || 'default',
          dealstage: input.stage || 'appointmentscheduled',
          description: input.description.slice(0, 65_000),
          ...(input.amount != null ? { amount: String(input.amount) } : {}),
        },
        associations: [assoc(input.contactId, HUBSPOT_ASSOC.dealToContact)],
      }),
    });
    return deal.id;
  }

  /** A note on the contact (and deal) timeline. */
  async createNote(input: { body: string; contactId: string; dealId?: string; at?: Date }) {
    const note = await this.request<{ id: string }>('/crm/v3/objects/notes', {
      method: 'POST',
      body: JSON.stringify({
        properties: { hs_timestamp: (input.at || new Date()).toISOString(), hs_note_body: input.body.slice(0, 65_000).replace(/\n/g, '<br>') },
        associations: [assoc(input.contactId, HUBSPOT_ASSOC.noteToContact), ...(input.dealId ? [assoc(input.dealId, HUBSPOT_ASSOC.noteToDeal)] : [])],
      }),
    });
    return note.id;
  }
}
