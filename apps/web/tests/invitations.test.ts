import { apiClient } from '../lib/api/client';
import { organizationsApi } from '../lib/api/organizations';

describe('Invitation Workflows & API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('sends organization invitation', async () => {
    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      message: 'Invitation sent',
      invitation: { email: 'partner@client.com', orgRole: 'member' },
    } as any);

    const res = await organizationsApi.inviteMember('org-1', {
      email: 'partner@client.com',
      role: 'member',
    });

    expect(res.message).toBe('Invitation sent');
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/organizations/org-1/invitations',
      { email: 'partner@client.com', role: 'member' }
    );
  });

  it('resends an existing pending invitation', async () => {
    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      message: 'Invitation resent',
      invitation: { _id: 'inv-1' },
    } as any);

    const res = await organizationsApi.resendInvitation('org-1', 'inv-1');
    expect(res.message).toBe('Invitation resent');
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/organizations/org-1/invitations/inv-1/resend',
      {}
    );
  });

  it('revokes a pending invitation', async () => {
    jest.spyOn(apiClient, 'delete').mockResolvedValueOnce({
      message: 'Invitation revoked successfully',
    } as any);

    const res = await organizationsApi.revokeInvitation('org-1', 'inv-1');
    expect(res.message).toBe('Invitation revoked successfully');
    expect(apiClient.delete).toHaveBeenCalledWith(
      '/api/v1/organizations/org-1/invitations/inv-1'
    );
  });
});
