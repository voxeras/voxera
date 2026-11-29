import mongoose from 'mongoose';
import { OrganizationMembershipModel } from '@voxera/db/models/organization-membership.model';
import { OrganizationModel } from '@voxera/db/models/organization.model';
import { WorkspaceMembershipModel } from '@voxera/db/models/workspace-membership.model';
import { SessionModel } from '@voxera/db/models/session.model';
import { NotificationDeviceModel } from '@voxera/db/models/notification-device.model';
import { UserModel } from '@voxera/db/models/user.model';
import { AuditLogModel } from '@voxera/db/models/audit-log.model';
import { PrivacyDeletionRequestModel } from '@voxera/db/models/privacy-deletion-request.model';
import { eraseUser, loadAllModels, RETAINED_COLLECTIONS, runDueDeletions } from '../src/modules/privacy/deletion-runner';
import { mockQuery } from './setup/mock-query';

beforeEach(() => {
  jest.restoreAllMocks();
  for (const m of [OrganizationMembershipModel, WorkspaceMembershipModel, SessionModel, NotificationDeviceModel]) {
    jest.spyOn(m, 'deleteMany').mockResolvedValue({} as never);
  }
  jest.spyOn(UserModel, 'updateOne').mockResolvedValue({} as never);
  jest.spyOn(OrganizationModel, 'updateOne').mockResolvedValue({} as never);
  jest.spyOn(OrganizationMembershipModel, 'updateOne').mockResolvedValue({} as never);
  jest.spyOn(AuditLogModel, 'create').mockResolvedValue({} as never);
});

function memberships(ownerships: unknown[], others: unknown[]) {
  jest.spyOn(OrganizationMembershipModel, 'find').mockImplementation(((filter: { orgRole?: string }) =>
    mockQuery(filter.orgRole === 'owner' ? ownerships : others)) as never);
}

describe('eraseUser', () => {
  it('anonymizes the person and removes their access', async () => {
    memberships([], []);
    await eraseUser('u1');
    const update = (UserModel.updateOne as jest.Mock).mock.calls[0][1];
    expect(update).toMatchObject({ email: 'deleted-u1@deleted.invalid', firstName: 'Deleted', avatar: null, mfaSecret: null, status: 'deactivated' });
    expect(SessionModel.deleteMany).toHaveBeenCalledWith({ userId: 'u1' });
    expect(NotificationDeviceModel.deleteMany).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('hands a solely owned organization to the longest-serving admin', async () => {
    memberships([{ organizationId: 'org1' }], [
      { _id: 'm2', userId: 'u2', orgRole: 'member' },
      { _id: 'm3', userId: 'u3', orgRole: 'admin' },
    ]);
    const outcomes = await eraseUser('u1');
    expect(outcomes).toEqual({ org1: 'transferred' });
    expect(OrganizationMembershipModel.updateOne).toHaveBeenCalledWith({ _id: 'm3' }, { orgRole: 'owner' });
    expect(OrganizationModel.updateOne).toHaveBeenCalledWith({ _id: 'org1' }, { ownerId: 'u3' });
  });

  it('deletes an organization nobody else is in', async () => {
    memberships([{ organizationId: 'org1' }], []);
    expect(await eraseUser('u1')).toEqual({ org1: 'organization_deleted' });
    expect(OrganizationModel.updateOne).toHaveBeenCalledWith({ _id: 'org1', deletedAt: null }, expect.objectContaining({ deletedAt: expect.any(Date) }));
  });

  it('leaves the organization alone when another owner exists', async () => {
    memberships([{ organizationId: 'org1' }], [{ _id: 'm2', userId: 'u2', orgRole: 'owner' }]);
    expect(await eraseUser('u1')).toEqual({ org1: 'kept' });
  });
});

describe('runDueDeletions', () => {
  it('marks a failed erase as failed instead of losing it', async () => {
    jest.spyOn(PrivacyDeletionRequestModel, 'findOneAndUpdate').mockResolvedValueOnce({ _id: 'r1', userId: 'u1' } as never).mockResolvedValue(null as never);
    jest.spyOn(OrganizationMembershipModel, 'find').mockImplementation((() => { throw new Error('db down'); }) as never);
    const update = jest.spyOn(PrivacyDeletionRequestModel, 'updateOne').mockResolvedValue({} as never);
    jest.spyOn(OrganizationModel, 'find').mockReturnValue(mockQuery([]));
    const summary = await runDueDeletions();
    expect(summary.failed).toBe(1);
    expect(update).toHaveBeenCalledWith({ _id: 'r1' }, expect.objectContaining({ status: 'failed', error: 'db down' }));
  });
});

it('sees every organization-scoped collection, including ones the API never imports', () => {
  loadAllModels();
  const scoped = Object.values(mongoose.models).filter((m) => m.schema.path('organizationId')).map((m) => m.collection.collectionName);
  expect(scoped).toEqual(expect.arrayContaining(['crm_customer_notes', 'crm_support_tickets', 'media_assets']));
  expect(Object.keys(RETAINED_COLLECTIONS)).toContain('subscriptions');
});
