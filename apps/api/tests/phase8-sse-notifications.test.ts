import { SseService } from '../src/modules/notifications/sse.service';
import { NotificationService } from '../src/modules/notifications/notification.service';
import { NotificationModel } from '../src/database/models/notification.model';

jest.mock('../src/database/models/notification.model', () => ({
  NotificationModel: {
    create: jest.fn(),
    find: jest.fn(),
    countDocuments: jest.fn(),
    updateOne: jest.fn(),
    updateMany: jest.fn(),
  },
}));

jest.mock('../src/database/models/notification-preferences.model', () => ({
  NotificationPreferencesModel: {
    findOne: jest.fn(),
    create: jest.fn(),
  },
}));

describe('Phase 8 — Real-Time Notification Infrastructure (SSE & Pub/Sub)', () => {
  describe('SseService', () => {
    let sseService: SseService;

    beforeEach(() => {
      sseService = new SseService();
    });

    afterEach(() => {
      sseService.stop();
    });

    it('adds and manages SSE clients per user', () => {
      const mockRes = {
        write: jest.fn(),
        end: jest.fn(),
      } as any;

      const client = sseService.addClient('client-1', 'user-1', 'org-1', mockRes);
      expect(client.id).toBe('client-1');
      expect(client.userId).toBe('user-1');
      expect(sseService.getConnectedCount()).toBe(1);
    });

    it('delivers events to the target user with organization isolation', () => {
      const mockRes = {
        write: jest.fn(),
        end: jest.fn(),
      } as any;

      sseService.addClient('client-1', 'user-1', 'org-1', mockRes);

      const delivered = sseService.sendToUser('user-1', 'notification:created', { title: 'Test' }, 'org-1');
      expect(delivered).toBe(true);
      expect(mockRes.write).toHaveBeenCalledWith(expect.stringContaining('event: notification:created'));
    });

    it('blocks event delivery if organizationId does not match (tenant isolation)', () => {
      const mockRes = {
        write: jest.fn(),
        end: jest.fn(),
      } as any;

      sseService.addClient('client-1', 'user-1', 'org-1', mockRes);

      // Attempt sending to a different organization
      const delivered = sseService.sendToUser('user-1', 'notification:created', { title: 'Test' }, 'org-2');
      expect(delivered).toBe(false);
      expect(mockRes.write).not.toHaveBeenCalled();
    });

    it('removes clients cleanly upon disconnection', () => {
      const mockRes = {
        write: jest.fn(),
        end: jest.fn(),
      } as any;

      const client = sseService.addClient('client-1', 'user-1', 'org-1', mockRes);
      expect(sseService.getConnectedCount()).toBe(1);

      sseService.removeClient(client);
      expect(sseService.getConnectedCount()).toBe(0);
      expect(mockRes.end).toHaveBeenCalled();
    });
  });

  describe('NotificationService with Real-Time Dispatch', () => {
    let notificationService: NotificationService;

    beforeEach(() => {
      jest.clearAllMocks();
      notificationService = new NotificationService();
    });

    it('persists notification to DB before dispatching real-time event', async () => {
      (NotificationModel.create as jest.Mock).mockResolvedValue({
        _id: 'notif-1',
        organizationId: 'org-1',
        userId: 'user-1',
        category: 'publication',
        title: 'Post Published',
        message: 'Your post was dispatched',
        read: false,
        createdAt: new Date(),
      });

      const result = await notificationService.createAndPublish({
        organizationId: 'org-1',
        userId: 'user-1',
        category: 'publication',
        title: 'Post Published',
        message: 'Your post was dispatched',
      });

      expect(result.id).toBe('notif-1');
      expect(result.title).toBe('Post Published');
      expect(NotificationModel.create).toHaveBeenCalled();
    });
  });
});
