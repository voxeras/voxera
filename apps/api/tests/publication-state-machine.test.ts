import { PublicationModel } from '../src/database/models/publication.model';
import { PublicationStatusHistoryModel } from '../src/database/models/publication-status-history.model';
import { OutboxEventModel } from '../src/database/models/outbox-event.model';
import { PublicationStateMachine } from '../src/modules/publications/publication-state-machine';
import { ConflictError } from '../src/common/errors/conflict-error';

describe('PublicationStateMachine (Phase 6 Suite)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(PublicationStatusHistoryModel, 'create').mockResolvedValue({} as any);
    jest.spyOn(OutboxEventModel, 'create').mockResolvedValue({} as any);
  });

  it('should successfully transition through valid publication lifecycle states', async () => {
    const mockPub: any = {
      _id: 'pub-doc-123',
      organizationId: 'org-test-1',
      workspaceId: 'ws-test-1',
      contentItemId: 'content-1',
      socialProviderAccountId: 'acc-1',
      provider: 'x',
      status: 'draft',
      save: jest.fn().mockResolvedValue(true),
    };

    // draft -> valid
    await PublicationStateMachine.transition(mockPub, 'valid', {
      source: 'system',
      reason: 'Validation passed',
    });
    expect(mockPub.status).toBe('valid');
    expect(mockPub.save).toHaveBeenCalled();

    // valid -> ready
    await PublicationStateMachine.transition(mockPub, 'ready', {
      source: 'user',
      actorId: 'user-1',
    });
    expect(mockPub.status).toBe('ready');

    // ready -> scheduled
    await PublicationStateMachine.transition(mockPub, 'scheduled', {
      source: 'user',
      actorId: 'user-1',
    });
    expect(mockPub.status).toBe('scheduled');

    // scheduled -> publishing
    await PublicationStateMachine.transition(mockPub, 'publishing', {
      source: 'worker',
    });
    expect(mockPub.status).toBe('publishing');

    // publishing -> published
    await PublicationStateMachine.transition(mockPub, 'published', {
      source: 'worker',
    });
    expect(mockPub.status).toBe('published');

    expect(PublicationStatusHistoryModel.create).toHaveBeenCalledTimes(5);
    expect(OutboxEventModel.create).toHaveBeenCalled();
  });

  it('should reject invalid publication status transitions with ConflictError', async () => {
    const mockPub: any = {
      _id: 'pub-doc-123',
      organizationId: 'org-test-1',
      workspaceId: 'ws-test-1',
      contentItemId: 'content-1',
      status: 'draft',
      save: jest.fn().mockResolvedValue(true),
    };

    // draft -> published directly is invalid!
    await expect(
      PublicationStateMachine.transition(mockPub, 'published', {
        source: 'user',
      })
    ).rejects.toThrow(ConflictError);
  });

  it('should record failure and retrying state transitions correctly', async () => {
    const mockPub: any = {
      _id: 'pub-doc-123',
      organizationId: 'org-test-1',
      workspaceId: 'ws-test-1',
      status: 'publishing',
      save: jest.fn().mockResolvedValue(true),
    };

    // publishing -> retrying
    await PublicationStateMachine.transition(mockPub, 'retrying', {
      source: 'worker',
      reason: 'Rate limit hit',
    });
    expect(mockPub.status).toBe('retrying');

    // retrying -> publishing
    await PublicationStateMachine.transition(mockPub, 'publishing', {
      source: 'worker',
      reason: 'Retry attempt #2',
    });
    expect(mockPub.status).toBe('publishing');

    // publishing -> failed
    await PublicationStateMachine.transition(mockPub, 'failed', {
      source: 'worker',
      reason: 'Terminal provider rejection',
    });
    expect(mockPub.status).toBe('failed');
  });
});
