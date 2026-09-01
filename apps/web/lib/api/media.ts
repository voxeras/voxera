import { apiClient } from './client';

export interface UploadSessionResponse {
  sessionId: string;
  uploadUrl: string;
  storageKey: string;
  expiresInSeconds: number;
}

export interface MediaAssetRecord {
  _id: string;
  organizationId: string;
  workspaceId: string;
  originalFilename: string;
  storageKey: string;
  url?: string;
  thumbnailUrl?: string;
  mimeType: string;
  mediaType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  durationSeconds?: number;
  processingStatus: string;
  createdAt: string;
}

export const mediaApi = {
  async createUploadSession(data: {
    filename: string;
    mimeType: string;
    sizeBytes: number;
  }): Promise<UploadSessionResponse> {
    return apiClient.post<UploadSessionResponse>('/api/v1/media/upload-session', data);
  },

  async confirmUpload(data: {
    sessionId: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    checksum?: string;
  }): Promise<MediaAssetRecord> {
    return apiClient.post<MediaAssetRecord>('/api/v1/media/confirm-upload', data);
  },

  async list(params?: { mediaType?: string; status?: string }): Promise<MediaAssetRecord[]> {
    return apiClient.get<MediaAssetRecord[]>('/api/v1/media', { params });
  },

  async getById(mediaAssetId: string): Promise<MediaAssetRecord> {
    return apiClient.get<MediaAssetRecord>(`/api/v1/media/${mediaAssetId}`);
  },

  async delete(mediaAssetId: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(`/api/v1/media/${mediaAssetId}`);
  },
};
