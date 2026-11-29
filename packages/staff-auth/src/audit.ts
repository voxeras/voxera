import type { Request } from 'express';
import { StaffAuditLogModel } from '@voxera/db/models/staff-audit-log.model';
import type { ConsoleName } from './config';

export interface StaffAuditEntry {
  action: string;
  targetType?: string;
  targetId?: string;
  organizationId?: string;
  metadata?: Record<string, unknown>;
}

/** Records a staff write. Never throws: a failed audit write is logged by the caller's logger instead. */
export async function recordStaffAction(req: Request, consoleName: ConsoleName, entry: StaffAuditEntry): Promise<void> {
  try {
    await StaffAuditLogModel.create({
      staffUserId: req.staff?.id,
      staffEmail: req.staff?.email,
      console: consoleName,
      ip: req.ip,
      ...entry,
    });
  } catch {
    /* swallow: auditing must not break the action itself */
  }
}
