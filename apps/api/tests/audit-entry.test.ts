import { auditEntry } from '../src/modules/audit/audit-entry';

describe('auditEntry', () => {
  const base = { organizationId: 'org-1', action: 'x.done', resourceType: 'thing', resourceId: 't-1' };

  it('uses a system actor when no actor or user is given', () => {
    expect(auditEntry(base).actor).toEqual({ id: 'system', name: 'System', email: '' });
  });

  it('builds the actor from a bare userId', () => {
    expect(auditEntry({ ...base, userId: 'u-1' }).actor).toEqual({ id: 'u-1', name: 'User', email: '' });
  });

  it('keeps a full actor as given', () => {
    const actor = { id: 'u-2', name: 'Ana', email: 'ana@example.com', ipAddress: '1.2.3.4' };
    expect(auditEntry({ ...base, actor, userId: 'ignored' }).actor).toEqual(actor);
  });

  it('stores details in metadata and drops fields the schema does not have', () => {
    const entry = auditEntry({ ...base, userId: 'u-1', details: { a: 1 }, metadata: { b: 2 } }) as Record<string, unknown>;
    expect(entry.metadata).toEqual({ b: 2, a: 1 });
    expect(entry).not.toHaveProperty('details');
    expect(entry).not.toHaveProperty('userId');
  });

  it('leaves before/after out when null so the schema default applies', () => {
    const entry = auditEntry({ ...base, before: null, after: { s: 1 } }) as Record<string, unknown>;
    expect(entry).not.toHaveProperty('before');
    expect(entry.after).toEqual({ s: 1 });
  });
});
