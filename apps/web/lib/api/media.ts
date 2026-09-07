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
    filename?: string;
    originalFilename?: string;
    mimeType?: string;
    type?: string;
    sizeBytes?: number;
    expectedSizeBytes?: number;
    size?: number;
  }): Promise<UploadSessionResponse> {
    const originalFilename = data.originalFilename || data.filename || 'upload';
    const mimeType = data.mimeType || data.type || 'application/octet-stream';
    const expectedSizeBytes = data.expectedSizeBytes || data.sizeBytes || data.size || 1024;

    const payload = {
      originalFilename,
      filename: originalFilename,
      mimeType,
      expectedSizeBytes,
      sizeBytes: expectedSizeBytes,
    };
    return apiClient.post<UploadSessionResponse>('/api/v1/media/upload-session', payload);
  },

  async confirmUpload(data: {
    sessionId: string;
    originalFilename?: string;
    filename?: string;
    mimeType?: string;
    type?: string;
    sizeBytes?: number;
    actualSizeBytes?: number;
    size?: number;
    checksum?: string;
  }): Promise<MediaAssetRecord> {
    const payload = {
      sessionId: data.sessionId,
      originalFilename: data.originalFilename || data.filename,
      mimeType: data.mimeType || data.type,
      actualSizeBytes: data.actualSizeBytes || data.sizeBytes || data.size,
      checksum: data.checksum,
    };
    return apiClient.post<MediaAssetRecord>('/api/v1/media/confirm-upload', payload);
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
