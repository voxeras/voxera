import { NotificationService } from '../src/modules/notifications/notification.service';
import { SearchService } from '../src/modules/search/search.service';
import { NotificationModel } from '../src/database/models/notification.model';
import { ContentItemModel } from '../src/database/models/content-item.model';
import { PublicationModel } from '../src/database/models/publication.model';
import { MediaAssetModel } from '../src/database/models/media-asset.model';
import { SocialConversationModel } from '../src/database/models/social-conversation.model';

describe('Phase 7 Notifications & Search Services', () => {
  let notifService: NotificationService;
  let searchService: SearchService;

  beforeEach(() => {
    jest.clearAllMocks();
    notifService = new NotificationService();
    searchService = new SearchService();
  });

  it('should list user notifications and mark them as read', async () => {
    jest.spyOn(NotificationModel, 'find').mockReturnValue({
      sort: jest.fn().mockReturnValue({
        limit: jest.fn().mockResolvedValue([
          {
            _id: 'notif-1',
            category: 'approval',
            title: 'Approval Required',
            message: 'Please review Q3 Post',
            read: false,
            createdAt: new Date(),
          },
        ]),
      }),
    } as any);

    jest.spyOn(NotificationModel, 'updateOne').mockResolvedValue({} as any);

    const list = await notifService.listNotifications('org-1', 'user-1');
    expect(list.length).toBe(1);

    const mark = await notifService.markAsRead('org-1', 'user-1', 'notif-1');
    expect(mark.success).toBe(true);
  });

  it('should execute deep multi-domain search across resources', async () => {
    jest.spyOn(ContentItemModel, 'find').mockReturnValue({
      limit: jest.fn().mockResolvedValue([
        {
          _id: 'content-1',
          title: 'Spring Campaign Reel',
          contentType: 'reel',
          status: 'ready',
        },
      ]),
    } as any);

    jest.spyOn(PublicationModel, 'find').mockReturnValue({
      limit: jest.fn().mockResolvedValue([]),
    } as any);

    jest.spyOn(MediaAssetModel, 'find').mockReturnValue({
      limit: jest.fn().mockResolvedValue([]),
    } as any);

    jest.spyOn(SocialConversationModel, 'find').mockReturnValue({
      limit: jest.fn().mockResolvedValue([]),
    } as any);

    const results = await searchService.search('org-1', 'ws-1', { q: 'Spring' });
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].type).toBe('content');
    expect(results[0].title).toBe('Spring Campaign Reel');
  });
});
