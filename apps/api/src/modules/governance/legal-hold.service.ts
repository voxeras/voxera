import { LegalHoldModel } from '@voxera/db/models/legal-hold.model';
import { AuditLogModel } from '@voxera/db/models/audit-log.model';
import { auditEntry } from '../audit/audit-entry';
import { NotFoundError } from '../../common/errors';

export class LegalHoldService {
  /**
   * Creates an active legal hold.
   */
  public async createHold(
    organizationId: string,
    userId: string,
    data: {
      name: string;
      description?: string;
      scope: {
        users?: string[];
        workspaces?: string[];
        contentIds?: string[];
        dataTypes?: string[];
      };
    }
  ) {
    const hold = await LegalHoldModel.create({
      organizationId,
      name: data.name,
      description: data.description,
      scope: data.scope,
      status: 'active',
      createdBy: userId,
    });

    await AuditLogModel.create(auditEntry({
      organizationId,
      userId,
      action: 'governance.legal_hold.created',
      resourceType: 'legal_hold',
      resourceId: hold._id.toString(),
      details: { name: data.name, scope: data.scope },
    }));

    return hold;
  }

  /**
   * Lists legal holds for an organization.
   */
  public async listHolds(organizationId: string) {
    return LegalHoldModel.find({ organizationId, deletedAt: null }).sort({ createdAt: -1 });
  }

  /**
   * Releases an active legal hold.
   */
  public async releaseHold(organizationId: string, holdId: string, userId: string) {
    const hold = await LegalHoldModel.findOne({ _id: holdId, organizationId, deletedAt: null });
    if (!hold) {
      throw new NotFoundError('Legal hold not found');
    }

    hold.status = 'released';
    hold.releasedAt = new Date();
    hold.releasedBy = userId;
    await hold.save();

    await AuditLogModel.create(auditEntry({
      organizationId,
      userId,
      action: 'governance.legal_hold.released',
      resourceType: 'legal_hold',
      resourceId: hold._id.toString(),
      details: { name: hold.name },
    }));

    return hold;
  }

  /**
   * Checks if an entity or data type is currently protected by an active legal hold.
   */
  public async isEntityProtected(
    organizationId: string,
    params: { userId?: string; workspaceId?: string; contentId?: string; dataType?: string }
  ): Promise<boolean> {
    const activeHolds = await LegalHoldModel.find({
      organizationId,
      status: 'active',
      deletedAt: null,
    });

    for (const hold of activeHolds) {
      if (params.userId && hold.scope?.users?.includes(params.userId)) return true;
      if (params.workspaceId && hold.scope?.workspaces?.includes(params.workspaceId)) return true;
      if (params.contentId && hold.scope?.contentIds?.includes(params.contentId)) return true;
      if (params.dataType && hold.scope?.dataTypes?.includes(params.dataType)) return true;
    }

    return false;
  }
}

export const legalHoldService = new LegalHoldService();
