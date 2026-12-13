export interface AuditEntryInput {
  organizationId: string;
  /** Who acted. Leave out for system events; pass userId when only the id is known. */
  actor?: { id: string; name?: string; email?: string; ipAddress?: string; userAgent?: string };
  userId?: string;
  action: string;
  resourceType: string;
  resourceId: string;
  requestId?: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  /** Free-form context for the event. Stored in metadata. */
  details?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

/**
 * Builds a complete audit entry for AuditLogModel.create: the schema requires an actor
 * and has no `details` or `userId` fields, so those are mapped here instead of being
 * silently dropped (or failing validation).
 */
export function auditEntry(input: AuditEntryInput) {
  const { actor, userId, details, metadata, before, after, ...rest } = input;
  const id = actor?.id ?? userId ?? 'system';
  return {
    ...rest,
    actor: {
      ...actor,
      id,
      name: actor?.name || (id === 'system' ? 'System' : 'User'),
      email: actor?.email ?? '',
    },
    ...(before !== undefined && before !== null ? { before } : {}),
    ...(after !== undefined && after !== null ? { after } : {}),
    ...(details || metadata ? { metadata: { ...metadata, ...details } } : {}),
  };
}
