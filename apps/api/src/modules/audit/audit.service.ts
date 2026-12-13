import { AuditLogModel } from '@voxera/db/models/audit-log.model';

export class AuditService {
  public async listLogs(
    organizationId: string,
    filters?: { actorId?: string; action?: string; resourceType?: string }
  ) {
    const query: any = { organizationId, deletedAt: null };
    if (filters?.actorId) query['actor.id'] = filters.actorId;
    if (filters?.action) query.action = filters.action;
    if (filters?.resourceType) query.resourceType = filters.resourceType;

    const logs = await AuditLogModel.find(query).sort({ createdAt: -1 }).limit(100);

    return logs.map((l) => ({
      id: l._id.toString(),
      action: l.action,
      actor: l.actor,
      resourceType: l.resourceType,
      resourceId: l.resourceId,
      details: l.after || l.metadata,
      createdAt: l.createdAt.toISOString(),
    }));
  }

  public async logEvent(
    organizationId: string,
    actor: { id: string; name: string; email: string; ipAddress?: string },
    action: string,
    resourceType: string,
    resourceId: string,
    changes?: { before?: Record<string, unknown>; after?: Record<string, unknown> }
  ) {
    // Redact any sensitive passwords or tokens
    const redact = (obj?: Record<string, unknown>) => {
      if (!obj) return undefined; // schema default stores null
      const sanitized: Record<string, unknown> = { ...obj };
      for (const key of Object.keys(sanitized)) {
        if (
          key.toLowerCase().includes('password') ||
          key.toLowerCase().includes('token') ||
          key.toLowerCase().includes('secret') ||
          key.toLowerCase().includes('key')
        ) {
          sanitized[key] = '[REDACTED]';
        }
      }
      return sanitized;
    };

    return await AuditLogModel.create({
      organizationId,
      actor,
      action,
      resourceType,
      resourceId,
      before: redact(changes?.before),
      after: redact(changes?.after),
    });
  }
}
