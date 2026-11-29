import { notificationsApi } from '../lib/api/notifications';
import { searchApi } from '../lib/api/search';
import { mockApi } from './helpers/mock-api';

describe('Frontend Phase F: Notifications & Search API', () => {
  it('lists notifications with the category filter', async () => {
    const { calls } = mockApi({ 'GET /api/v1/notifications': [{ id: 'n1', title: 'Published', read: false }] });
    expect(await notificationsApi.list({ category: 'publishing' })).toHaveLength(1);
    expect(calls[0].query.get('category')).toBe('publishing');
  });

  it('marks notifications read and reports real failures instead of fake success', async () => {
    mockApi({ 'PATCH /api/v1/notifications/n1/read': { success: true }, 'POST /api/v1/notifications/read-all': { success: true } });
    await expect(notificationsApi.markAsRead('n1')).resolves.toEqual({ success: true });
    await expect(notificationsApi.markAllAsRead()).resolves.toEqual({ success: true });

    mockApi({ 'PATCH /api/v1/notifications/n1/read': { status: 500, error: { code: 'INTERNAL', message: 'boom' } } });
    await expect(notificationsApi.markAsRead('n1')).rejects.toMatchObject({ statusCode: 500 });
  });

  it('builds an authenticated, tenant-scoped live stream URL', () => {
    const created: string[] = [];
    (global as any).window = {};
    (global as any).EventSource = class {
      constructor(url: string) {
        created.push(url);
      }
    };
    notificationsApi.createStream({ token: 'tok', organizationId: 'org-1', workspaceId: 'ws-1' });
    const url = new URL(created[0]);
    expect(url.pathname).toBe('/api/v1/notifications/stream');
    expect(url.searchParams.get('token')).toBe('tok');
    expect(url.searchParams.get('organizationId')).toBe('org-1');
    expect(url.searchParams.get('workspaceId')).toBe('ws-1');
    delete (global as any).window;
  });

  it('runs global search with the query', async () => {
    const { calls } = mockApi({ 'GET /api/v1/search': [{ id: 'c1', type: 'content', title: 'Reel launch' }] });
    expect((await searchApi.query({ q: 'Reel' }))[0].title).toBe('Reel launch');
    expect(calls[0].query.get('q')).toBe('Reel');
  });
});
