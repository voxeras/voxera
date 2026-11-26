import { AuditIntegrityService } from '../src/modules/governance/audit-integrity.service';
import { legalHoldService } from '../src/modules/governance/legal-hold.service';
import { LegalHoldModel } from '../src/database/models/legal-hold.model';
import { AuditLogModel } from '../src/database/models/audit-log.model';

jest.mock('../src/database/models/legal-hold.model', () => {
  const holds = new Map<string, any>();
  return {
    LegalHoldModel: {
      create: jest.fn().mockImplementation((h: any) => {
        const id = `hold-${Date.now()}`;
        const item = { _id: id, ...h, save: jest.fn().mockResolvedValue(true) };
        holds.set(id, item);
        return Promise.resolve(item);
      }),
      find: jest.fn().mockImplementation((q: any) => {
        return Promise.resolve(
          Array.from(holds.values()).filter(
            (h) => h.organizationId === q.organizationId && (!q.status || h.status === q.status)
          )
        );
      }),
      findOne: jest.fn().mockImplementation((q: any) => Promise.resolve(holds.get(q._id) || null)),
    },
  };
});

jest.mock('../src/database/models/audit-log.model', () => {
  let logs: any[] = [];
  return {
    AuditLogModel: {
      create: jest.fn().mockImplementation((l: any) => {
        logs.push(l);
        return Promise.resolve({ _id: 'audit-1', ...l });
      }),
      find: jest.fn().mockImplementation(() => ({
        sort: () => Promise.resolve(logs),
      })),
      __setLogs: (newLogs: any[]) => {
        logs = newLogs;
      },
    },
  };
});

describe('Phase 10: Governance, Legal Holds & Immutable Cryptographic Audit Chain', () => {
  const orgId = 'org-gov-test';

  it('should create an active legal hold and protect scoped resources from deletion', async () => {
    const hold = await legalHoldService.createHold(orgId, 'user-legal', {
      name: 'SEC Compliance Hold #104',
      scope: {
        users: ['u-101'],
        dataTypes: ['publications', 'audit_logs'],
      },
    });

    expect(hold.status).toBe('active');
    expect(hold.name).toBe('SEC Compliance Hold #104');

    // Test protected resource verification
    const isUserProtected = await legalHoldService.isEntityProtected(orgId, { userId: 'u-101' });
    expect(isUserProtected).toBe(true);

    const isAuditProtected = await legalHoldService.isEntityProtected(orgId, { dataType: 'audit_logs' });
    expect(isAuditProtected).toBe(true);

    const isUnrelatedProtected = await legalHoldService.isEntityProtected(orgId, { userId: 'u-999' });
    expect(isUnrelatedProtected).toBe(false);
  });

  it('should compute cryptographic SHA-256 block hashes and verify audit log integrity', async () => {
    const prevHash = 'GENESIS_BLOCK_HASH_VOXERA';
    const record1 = {
      action: 'content.published',
      resourceType: 'publication',
      resourceId: 'pub-1',
      userId: 'u-1',
      organizationId: orgId,
      details: { channel: 'instagram' },
      createdAt: new Date('2026-08-28T10:00:00Z'),
    };

    const hash1 = AuditIntegrityService.computeRecordHash(prevHash, record1);
    expect(hash1).toBeDefined();
    expect(typeof hash1).toBe('string');
    expect(hash1.length).toBe(64); // SHA-256 hex string

    // Link block 2 to block 1's hash
    const record2 = {
      action: 'security.policy.updated',
      resourceType: 'security_policy',
      resourceId: 'sec-1',
      userId: 'u-1',
      organizationId: orgId,
      details: { enforceSso: true },
      createdAt: new Date('2026-08-28T11:00:00Z'),
    };

    const hash2 = AuditIntegrityService.computeRecordHash(hash1, record2);
    expect(hash2).toBeDefined();
    expect(hash2).not.toBe(hash1);

    // Populate mock records
    (AuditLogModel as any).__setLogs([
      {
        _id: 'rec-1',
        toObject: () => record1,
        recordHash: hash1,
        ...record1,
      },
      {
        _id: 'rec-2',
        toObject: () => record2,
        recordHash: hash2,
        ...record2,
      },
    ]);

    const verification = await new AuditIntegrityService().verifyIntegrity(orgId);
    expect(verification.valid).toBe(true);
    expect(verification.totalRecordsChecked).toBe(2);
    expect(verification.tamperedRecordIds).toHaveLength(0);
  });

  it('should detect tampered audit records when hash chain does not match', async () => {
    const prevHash = 'GENESIS_BLOCK_HASH_VOXERA';
    const record1 = {
      action: 'content.published',
      resourceType: 'publication',
      resourceId: 'pub-1',
      userId: 'u-1',
      organizationId: orgId,
      details: { channel: 'instagram' },
      createdAt: new Date('2026-08-28T10:00:00Z'),
    };
    const hash1 = AuditIntegrityService.computeRecordHash(prevHash, record1);

    // Tampered payload
    const tamperedRecord = {
      action: 'content.deleted', // Altered!
      resourceType: 'publication',
      resourceId: 'pub-1',
      userId: 'attacker',
      organizationId: orgId,
      details: {},
      createdAt: new Date('2026-08-28T10:00:00Z'),
    };

    (AuditLogModel as any).__setLogs([
      {
        _id: 'tampered-rec-1',
        toObject: () => tamperedRecord,
        recordHash: hash1, // Stored hash was for record1, but content changed!
        ...tamperedRecord,
      },
    ]);

    const verification = await new AuditIntegrityService().verifyIntegrity(orgId);
    expect(verification.valid).toBe(false);
    expect(verification.tamperedRecordIds).toContain('tampered-rec-1');
  });
});
