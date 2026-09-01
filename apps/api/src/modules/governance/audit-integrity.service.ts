import crypto from 'crypto';
import { AuditLogModel } from '../../database/models/audit-log.model';
import { AuditIntegrityResult } from '@voxera/types';

export class AuditIntegrityService {
  /**
   * Computes deterministic SHA-256 hash of an audit record linked to the previous record hash.
   */
  public static computeRecordHash(previousHash: string, record: Record<string, any>): string {
    const normalized = JSON.stringify({
      action: record.action,
      resourceType: record.resourceType,
      resourceId: record.resourceId,
      userId: record.userId,
      organizationId: record.organizationId,
      details: record.details,
      createdAt: record.createdAt instanceof Date ? record.createdAt.toISOString() : record.createdAt,
    });

    return crypto
      .createHash('sha256')
      .update(`${previousHash}:${normalized}`)
      .digest('hex');
  }

  /**
   * Verifies the cryptographic integrity of the audit trail for an organization or entire system.
   */
  public async verifyIntegrity(organizationId?: string): Promise<AuditIntegrityResult> {
    const filter = organizationId ? { organizationId } : {};
    const records = await AuditLogModel.find(filter).sort({ createdAt: 1 });

    const tamperedRecordIds: string[] = [];
    let previousHash = 'GENESIS_BLOCK_HASH_VOXERA';

    for (const record of records) {
      // If record has stored hash, check it
      const expectedHash = AuditIntegrityService.computeRecordHash(previousHash, record.toObject());

      if ((record as any).recordHash && (record as any).recordHash !== expectedHash) {
        tamperedRecordIds.push(record._id.toString());
      }

      previousHash = (record as any).recordHash || expectedHash;
    }

    return {
      valid: tamperedRecordIds.length === 0,
      totalRecordsChecked: records.length,
      tamperedRecordIds,
      lastValidHash: previousHash,
      verifiedAt: new Date(),
    };
  }
}

export const auditIntegrityService = new AuditIntegrityService();
