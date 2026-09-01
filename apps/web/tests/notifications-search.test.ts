import { notificationsApi } from '../lib/api/notifications';
import { searchApi } from '../lib/api/search';

describe('Frontend Phase F: Notifications & Search API', () => {
  it('should list notifications and support category filters', async () => {
    const notifs = await notificationsApi.list();
    expect(notifs).toBeDefined();
    expect(notifs.length).toBeGreaterThan(0);
    expect(notifs[0]).toHaveProperty('category');
  });

  it('should mark single and all notifications as read', async () => {
    const markOne = await notificationsApi.markAsRead('notif-1');
    expect(markOne.success).toBe(true);

    const markAll = await notificationsApi.markAllAsRead();
    expect(markAll.success).toBe(true);
  });

  it('should perform deep global search across workspace resources', async () => {
    const results = await searchApi.query({ q: 'Reel' });
    expect(results).toBeDefined();
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].title.toLowerCase()).toContain('reel');
  });
});
