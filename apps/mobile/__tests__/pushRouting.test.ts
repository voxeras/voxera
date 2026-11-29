import { targetFromData, targetFromUrl } from '../src/services/pushRouting';

describe('targetFromUrl', () => {
  it('opens an approval and reads the action and tenant', () => {
    expect(targetFromUrl('voxera://approvals/abc123?action=approve&organizationId=o1&workspaceId=w1')).toEqual({
      screen: 'approvals',
      id: 'abc123',
      action: 'approve',
      organizationId: 'o1',
      workspaceId: 'w1',
    });
  });

  it('maps conversations and posts', () => {
    expect(targetFromUrl('voxera://inbox/c9')).toEqual({ screen: 'inbox-thread', id: 'c9' });
    expect(targetFromUrl('voxera://history/p7')).toEqual({ screen: 'history', id: 'p7' });
  });

  it('ignores unknown or incomplete links', () => {
    expect(targetFromUrl('voxera://connect?ok=1')).toBeNull();
    expect(targetFromUrl('voxera://inbox')).toBeNull();
    expect(targetFromUrl('https://example.com/approvals/1')).toBeNull();
    expect(targetFromUrl('voxera://approvals?action=approve')).toEqual({ screen: 'approvals' });
  });

  it('ignores actions it does not know', () => {
    expect(targetFromUrl('voxera://approvals/a1?action=delete')).toEqual({ screen: 'approvals', id: 'a1' });
  });
});

describe('targetFromData', () => {
  it('routes approval pushes and carries the button action', () => {
    expect(targetFromData({ category: 'approval', approvalRequestId: 'a1', workspaceId: 'w1' }, 'reject')).toEqual({
      screen: 'approvals',
      id: 'a1',
      action: 'reject',
      workspaceId: 'w1',
    });
  });

  it('routes conversations, failed posts and other notifications', () => {
    expect(targetFromData({ category: 'inbox', conversationId: 'c1' })).toEqual({ screen: 'inbox-thread', id: 'c1' });
    expect(targetFromData({ category: 'publication', publicationId: 'p1' })).toEqual({ screen: 'history', id: 'p1' });
    expect(targetFromData({ category: 'system', link: 'voxera://notifications' })).toEqual({ screen: 'notifications' });
    expect(targetFromData({})).toBeNull();
    expect(targetFromData(null)).toBeNull();
  });
});
