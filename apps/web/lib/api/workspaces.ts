import { apiClient } from './client';
import type { Workspace, WorkspaceMembership, WorkspaceRole } from '@voxera/types';

export interface CreateWorkspaceInput {
  name: string;
  slug?: string;
  description?: string;
  color?: string;
  timezone?: string;
}

export const workspacesApi = {
  async list(): Promise<Workspace[]> {
    return apiClient.get<Workspace[]>('/api/v1/workspaces');
  },

  async create(data: CreateWorkspaceInput): Promise<Workspace> {
    return apiClient.post<Workspace>('/api/v1/workspaces', data);
  },

  async getById(workspaceId: string): Promise<Workspace> {
    return apiClient.get<Workspace>(`/api/v1/workspaces/${workspaceId}`);
  },

  async update(
    workspaceId: string,
    data: Partial<CreateWorkspaceInput> & {
      settings?: {
        timezone?: string;
        queueSlots?: Array<{ weekday: number; time: string; paused?: boolean }>;
        rssFeeds?: Array<{ url: string; socialProviderAccountId: string; paused?: boolean }>;
        hashtagGroups?: Array<{ name: string; tags: string[] }>;
        bioLinks?: Array<{ title: string; code: string }>;
        bioText?: string;
        bioAvatarUrl?: string;
        bioSocials?: Array<{ label: string; url: string }>;
      };
    }
  ): Promise<Workspace> {
    return apiClient.patch<Workspace>(`/api/v1/workspaces/${workspaceId}`, data);
  },

  async delete(workspaceId: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(`/api/v1/workspaces/${workspaceId}`);
  },

  async getMembers(workspaceId: string): Promise<WorkspaceMembership[]> {
    return apiClient.get<WorkspaceMembership[]>(`/api/v1/workspaces/${workspaceId}/members`);
  },

  async addMember(
    workspaceId: string,
    data: { userId: string; workspaceRole: WorkspaceRole }
  ): Promise<WorkspaceMembership> {
    return apiClient.post<WorkspaceMembership>(
      `/api/v1/workspaces/${workspaceId}/members`,
      data
    );
  },

  async updateMemberRole(
    workspaceId: string,
    memberId: string,
    workspaceRole: WorkspaceRole
  ): Promise<WorkspaceMembership> {
    return apiClient.patch<WorkspaceMembership>(
      `/api/v1/workspaces/${workspaceId}/members/${memberId}`,
      { workspaceRole }
    );
  },

  async removeMember(workspaceId: string, memberId: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(
      `/api/v1/workspaces/${workspaceId}/members/${memberId}`
    );
  },
};
