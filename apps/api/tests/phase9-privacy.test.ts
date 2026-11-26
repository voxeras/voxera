import { privacyService } from '../src/modules/privacy/privacy.service';
import { PrivacyExportRequestModel } from '../src/database/models/privacy-export-request.model';
import { PrivacyDeletionRequestModel } from '../src/database/models/privacy-deletion-request.model';
import { enqueueJob } from '../src/common/services/job-queue';

jest.mock('../src/common/services/job-queue', () => ({ enqueueJob: jest.fn().mockResolvedValue(undefined) }));

jest.mock('../src/database/models/audit-log.model', () => ({
  AuditLogModel: {
    create: jest.fn().mockResolvedValue({ _id: 'audit-1' }),
  },
}));

jest.mock('../src/database/models/privacy-export-request.model', () => {
  const exportsStore = new Map<string, any>();
  return {
    PrivacyExportRequestModel: {
      create: jest.fn().mockImplementation((data: any) => {
        const id = `export-${Date.now()}`;
        const item = { _id: id, ...data };
        exportsStore.set(id, item);
        return Promise.resolve(item);
      }),
      findById: jest.fn().mockImplementation((id: string) => Promise.resolve(exportsStore.get(id) || null)),
      findOne: jest.fn().mockImplementation((q: any) => {
        if (q._id) return Promise.resolve(exportsStore.get(q._id) || null);
        return Promise.resolve(null);
      }),
    },
  };
});

jest.mock('../src/database/models/privacy-deletion-request.model', () => {
  const deletionStore = new Map<string, any>();
  return {
    PrivacyDeletionRequestModel: {
      create: jest.fn().mockImplementation((data: any) => {
        const id = `del-${Date.now()}`;
        const item = {
          _id: id,
          ...data,
          save: jest.fn().mockImplementation(function (this: any) {
            deletionStore.set(this._id, this);
            return Promise.resolve(this);
          }),
        };
        deletionStore.set(id, item);
        return Promise.resolve(item);
      }),
      findById: jest.fn().mockImplementation((id: string) => Promise.resolve(deletionStore.get(id) || null)),
      findOne: jest.fn().mockImplementation((q: any) => {
        if (q._id) return Promise.resolve(deletionStore.get(q._id) || null);
        for (const item of deletionStore.values()) {
          if (item.userId === q.userId) return Promise.resolve(item);
        }
        return Promise.resolve(null);
      }),
    },
  };
});

describe('Phase 9: Data Retention, Privacy & GDPR/CCPA Compliance', () => {
  const userId = 'usr-gdpr-1';
  const orgId = 'org-gdpr-1';

  it('should create an asynchronous data export request with download expiration', async () => {
    const res = await privacyService.requestDataExport(userId, orgId);

    expect(res).toHaveProperty('exportId');
    // The archive is built by the worker; no download link exists until it finishes.
    expect(res.status).toBe('requested');
    expect(res.downloadUrl).toBeFalsy();
    expect(res.expiresAt).toBeDefined();
    expect(enqueueJob).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ exportId: res.exportId, userId, organizationId: orgId }),
      'privacy-export'
    );

    const stored = await PrivacyExportRequestModel.findById(res.exportId);
    expect(stored).toBeDefined();
    expect(stored?.userId).toBe(userId);
  });

  it('should schedule an account deletion request with a 30-day grace period', async () => {
    const res = await privacyService.requestAccountDeletion(userId, orgId, 'Moving away from social platforms');

    expect(res).toHaveProperty('requestId');
    expect(res.status).toBe('grace_period');
    expect(res.gracePeriodEndsAt).toBeDefined();

    const stored = await PrivacyDeletionRequestModel.findById(res.requestId);
    expect(stored).toBeDefined();
    expect(stored?.reason).toBe('Moving away from social platforms');
  });

  it('should cancel a deletion request within the grace period', async () => {
    const request = await privacyService.requestAccountDeletion('usr-gdpr-2', orgId);
    const cancelRes = await privacyService.cancelDeletionRequest('usr-gdpr-2', request.requestId);

    expect(cancelRes.success).toBe(true);

    const stored = await PrivacyDeletionRequestModel.findById(request.requestId);
    expect(stored?.status).toBe('cancelled');
    expect(stored?.cancelledAt).toBeDefined();
  });
});
