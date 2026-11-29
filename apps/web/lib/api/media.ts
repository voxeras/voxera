import { apiClient } from './client';

export interface UploadSessionResponse {
  sessionId: string;
  uploadUrl: string;
  storageKey: string;
  expiresInSeconds: number;
  uploadHeaders?: Record<string, string>;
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
  metadata?: { altText?: string };
}

export interface VideoEditJob {
  id: string;
  status: 'queued' | 'processing' | 'done' | 'failed';
  sourceAssetId: string;
  resultAssetId: string | null;
  startMs: number;
  endMs: number;
  error: string | null;
}

/**
 * PUT a file to a presigned S3/MinIO URL using only the headers the API signed.
 * Extra headers (or SDK checksum headers the browser cannot send) cause 403.
 */
export function putFileToPresignedUrl(
  uploadUrl: string,
  file: Blob,
  headers: Record<string, string> = {},
  onProgress?: (percentage: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);

    const resolvedHeaders =
      headers && Object.keys(headers).length > 0
        ? headers
        : { 'Content-Type': (file as File).type || 'application/octet-stream' };

    for (const [key, value] of Object.entries(resolvedHeaders)) {
      if (value) {
        xhr.setRequestHeader(key, value);
      }
    }

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error(`Storage upload failed with status ${xhr.status}`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during storage upload'));
    xhr.send(file);
  });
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

  async updateAltText(mediaAssetId: string, altText: string): Promise<MediaAssetRecord> {
    return apiClient.patch<MediaAssetRecord>(`/api/v1/media/${mediaAssetId}`, { altText });
  },

  async delete(mediaAssetId: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(`/api/v1/media/${mediaAssetId}`);
  },

  /** The image itself, fetched through the API so the editor's canvas isn't blocked by CORS. */
  async content(mediaAssetId: string): Promise<Blob> {
    return apiClient.get<Blob>(`/api/v1/media/${mediaAssetId}/content`, { responseType: 'blob' });
  },

  async trim(mediaAssetId: string, range: { startMs: number; endMs: number }): Promise<VideoEditJob> {
    return apiClient.post<VideoEditJob>(`/api/v1/media/${mediaAssetId}/trim`, range);
  },

  async videoEdit(jobId: string): Promise<VideoEditJob & { asset: MediaAssetRecord | null }> {
    return apiClient.get<VideoEditJob & { asset: MediaAssetRecord | null }>(`/api/v1/media/video-edits/${jobId}`);
  },

  async studioSave(data: { dataUrl: string; filename?: string; caption?: string }): Promise<MediaAssetRecord> {
    return apiClient.post<MediaAssetRecord>('/api/v1/media/studio', data);
  },

  canvaStatus: () => apiClient.get<{ available: boolean; connected: boolean; note: string | null }>('/api/v1/canva/status'),
  canvaConnect: () => apiClient.get<{ authorizationUrl: string }>('/api/v1/canva/connect'),
  canvaImport: (exportUrl: string) => apiClient.post<MediaAssetRecord>('/api/v1/canva/import', { exportUrl }),
};

export const aiImagesApi = {
  generate: (body: { prompt: string; aspect: 'square' | 'portrait' | 'landscape'; count: number; brandColors?: string[] }) =>
    apiClient.post<{ assets: MediaAssetRecord[]; creditsUsed: number; provider: string }>('/api/v1/ai/images', body),
};
