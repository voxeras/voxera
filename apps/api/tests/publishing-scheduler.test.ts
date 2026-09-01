import { PublicationModel } from '../src/database/models/publication.model';
import { ContentItemModel } from '../src/database/models/content-item.model';
import { OutboxEventModel } from '../src/database/models/outbox-event.model';
import { PublicationStatusHistoryModel } from '../src/database/models/publication-status-history.model';
import { publicationSchedulerService } from '../src/modules/publishing/publication-scheduler.service';
import type { TenantContext } from '@voxera/types';

describe('PublicationSchedulerService (Phase 6 Suite)', () => {
  const mockTenantContext: TenantContext = {
    userId: 'user-123',
    email: 'creator@voxera.io',
    organizationId: 'org-test-1',
    workspaceId: 'ws-test-1',
    orgRole: 'owner',
    workspaceRole: 'manager',
    permissions: ['*:*'],
    requestId: 'req-sched-test',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(OutboxEventModel, 'create').mockResolvedValue({} as any);
    jest.spyOn(PublicationStatusHistoryModel, 'create').mockResolvedValue({} as any);
  });

  it('should schedule publication with IANA timezone and bind exact content version', async () => {
    const mockPub: any = {
      _id: 'pub-1',
      organizationId: 'org-test-1',
      workspaceId: 'ws-test-1',
      contentItemId: 'content-1',
      status: 'ready',
      save: jest.fn().mockResolvedValue(true),
    };

    const mockContent: any = {
      _id: 'content-1',
      currentVersion: 3,
      status: 'ready',
    };

    jest.spyOn(PublicationModel, 'findOne').mockResolvedValue(mockPub);
    jest.spyOn(ContentItemModel, 'findById').mockResolvedValue(mockContent);

    const futureDate = new Date(Date.now() + 86400000);
    const scheduled = await publicationSchedulerService.schedulePublication(
      'user-123',
      mockTenantContext,
      'pub-1',
      {
        scheduledAt: futureDate,
        timezone: 'Asia/Kolkata',
      }
    );

    expect(scheduled.status).toBe('scheduled');
    expect(scheduled.scheduledContentVersion).toBe(3);
    expect(scheduled.timezone).toBe('Asia/Kolkata');
    expect(scheduled.dispatchState).toBe('pending');
    expect(mockPub.save).toHaveBeenCalled();
  });

  it('should reschedule and update future datetime safely', async () => {
    const mockPub: any = {
      _id: 'pub-2',
      organizationId: 'org-test-1',
      workspaceId: 'ws-test-1',
      contentItemId: 'content-1',
      status: 'scheduled',
      scheduledContentVersion: 1,
      save: jest.fn().mockResolvedValue(true),
    };

    const mockContent: any = {
      _id: 'content-1',
      currentVersion: 1,
      status: 'ready',
    };

    jest.spyOn(PublicationModel, 'findOne').mockResolvedValue(mockPub);
    jest.spyOn(ContentItemModel, 'findById').mockResolvedValue(mockContent);

    const newDate = new Date(Date.now() + 7200000);
    const rescheduled = await publicationSchedulerService.reschedulePublication(
      'user-123',
      mockTenantContext,
      'pub-2',
      {
        scheduledAt: newDate,
        timezone: 'Europe/London',
      }
    );

    expect(rescheduled.status).toBe('scheduled');
    expect(rescheduled.timezone).toBe('Europe/London');
    expect(rescheduled.scheduledAtUtc?.getTime()).toBe(newDate.getTime());
    expect(mockPub.save).toHaveBeenCalled();
  });

  it('should cancel a scheduled publication and mark dispatch completed', async () => {
    const mockPub: any = {
      _id: 'pub-3',
      organizationId: 'org-test-1',
      workspaceId: 'ws-test-1',
      status: 'scheduled',
      save: jest.fn().mockResolvedValue(true),
    };

    jest.spyOn(PublicationModel, 'findOne').mockResolvedValue(mockPub);

    const cancelled = await publicationSchedulerService.cancelPublication(
      'user-123',
      mockTenantContext,
      'pub-3',
      'Campaign cancelled by client'
    );

    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.dispatchState).toBe('completed');
  });

  it('should claim due publications atomically and recover stale claims', async () => {
    const mockPub: any = {
      _id: 'pub-4',
      organizationId: 'org-test-1',
      workspaceId: 'ws-test-1',
      status: 'scheduled',
      dispatchState: 'pending',
    };

    jest.spyOn(PublicationModel, 'find').mockReturnValue({
      limit: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue([mockPub]),
      }),
    } as any);

    jest.spyOn(PublicationModel, 'findOneAndUpdate').mockResolvedValue({
      ...mockPub,
      dispatchState: 'claimed',
    } as any);

    const claimedList = await publicationSchedulerService.claimDuePublications(10, 'worker-1');
    expect(claimedList.length).toBe(1);
    expect(claimedList[0].dispatchState).toBe('claimed');

    jest.spyOn(PublicationModel, 'updateMany').mockResolvedValue({
      modifiedCount: 2,
    } as any);

    const recovered = await publicationSchedulerService.recoverStaleClaims(300000);
    expect(recovered).toBe(2);
  });

  it('should return publications for workspace calendar planning', async () => {
    const mockPubs = [
      { _id: 'pub-cal-1', scheduledAtUtc: new Date() },
      { _id: 'pub-cal-2', scheduledAtUtc: new Date() },
    ];

    jest.spyOn(PublicationModel, 'find').mockReturnValue({
      sort: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockPubs),
      }),
    } as any);

    const from = new Date(Date.now() - 86400000);
    const to = new Date(Date.now() + 86400000 * 7);

    const calendarItems = await publicationSchedulerService.getCalendar(mockTenantContext, {
      from,
      to,
    });

    expect(calendarItems).toHaveLength(2);
  });
});
