import { apiClient } from './client';
import type { Organization, OrganizationMembership, OrgRole } from '@voxera/types';

export interface CreateOrganizationInput {
  name: string;
  slug?: string;
  industry?: string;
  billingEmail?: string;
  timezone?: string;
}

export interface InviteMemberInput {
  email: string;
  role: OrgRole;
}

export const organizationsApi = {
  async list(): Promise<Organization[]> {
    return apiClient.get<Organization[]>('/api/v1/organizations', { skipTenantContext: true });
  },

  async create(data: CreateOrganizationInput): Promise<Organization> {
    return apiClient.post<Organization>('/api/v1/organizations', data, { skipTenantContext: true });
  },

  async getById(orgId: string): Promise<Organization> {
    return apiClient.get<Organization>(`/api/v1/organizations/${orgId}`);
  },

  async update(orgId: string, data: Partial<CreateOrganizationInput>): Promise<Organization> {
    return apiClient.patch<Organization>(`/api/v1/organizations/${orgId}`, data);
  },

  async delete(orgId: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(`/api/v1/organizations/${orgId}`);
  },

  async transferOwnership(orgId: string, newOwnerId: string): Promise<{ message: string }> {
    return apiClient.post<{ message: string }>(`/api/v1/organizations/${orgId}/transfer-ownership`, {
      newOwnerId,
    });
  },

  async getMembers(orgId: string): Promise<OrganizationMembership[]> {
    return apiClient.get<OrganizationMembership[]>(`/api/v1/organizations/${orgId}/members`);
  },

  async updateMemberRole(orgId: string, memberId: string, orgRole: OrgRole): Promise<OrganizationMembership> {
    return apiClient.patch<OrganizationMembership>(
      `/api/v1/organizations/${orgId}/members/${memberId}`,
      { orgRole }
    );
  },

  async removeMember(orgId: string, memberId: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(`/api/v1/organizations/${orgId}/members/${memberId}`);
  },

  async leave(orgId: string): Promise<{ message: string }> {
    return apiClient.post<{ message: string }>(`/api/v1/organizations/${orgId}/leave`, {});
  },

  async getInvitations(orgId: string): Promise<any[]> {
    return apiClient.get<any[]>(`/api/v1/organizations/${orgId}/invitations`);
  },

  async inviteMember(orgId: string, data: InviteMemberInput): Promise<{ message: string; invitation: unknown }> {
    return apiClient.post<{ message: string; invitation: unknown }>(
      `/api/v1/organizations/${orgId}/invitations`,
      data
    );
  },

  async resendInvitation(orgId: string, invitationId: string): Promise<{ message: string; invitation: unknown }> {
    return apiClient.post<{ message: string; invitation: unknown }>(
      `/api/v1/organizations/${orgId}/invitations/${invitationId}/resend`,
      {}
    );
  },

  async revokeInvitation(orgId: string, invitationId: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(
      `/api/v1/organizations/${orgId}/invitations/${invitationId}`
    );
  },

  async getInvitationByToken(token: string): Promise<{
    invitation: {
      organizationName: string;
      orgRole: string;
      inviterName?: string;
      email: string;
      expiresAt: string;
    };
  }> {
    return apiClient.get<{
      invitation: {
        organizationName: string;
        orgRole: string;
        inviterName?: string;
        email: string;
        expiresAt: string;
      };
    }>(`/api/v1/invitations/${token}`, { skipTenantContext: true });
  },

  async acceptInvitation(token: string): Promise<{ message: string; organizationId: string }> {
    return apiClient.post<{ message: string; organizationId: string }>(
      `/api/v1/invitations/${token}/accept`,
      {},
      { skipTenantContext: true }
    );
  },
};
