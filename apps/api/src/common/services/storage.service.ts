import path from 'path';
import crypto from 'crypto';
import type { MediaType } from '@voxera/types';
import { config } from '../../config';

export interface PresignedUploadResult {
  uploadUrl: string;
  storageKey: string;
  headers: Record<string, string>;
  expiresAt: Date;
}

export class StorageService {
  private readonly endpoint: string;
  private readonly bucket: string;

  constructor() {
    this.endpoint = config.s3.endpoint || 'http://localhost:9000';
    this.bucket = config.s3.bucket || 'voxera-media';
  }

  /**
   * Generates a unique, hierarchical storage key for a tenant asset.
   */
  generateStorageKey(
    organizationId: string,
    workspaceId: string,
    originalFilename: string
  ): string {
    const ext = path.extname(originalFilename).toLowerCase() || '';
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const randomHex = crypto.randomBytes(16).toString('hex');

    return `${organizationId}/${workspaceId}/${year}/${month}/${randomHex}${ext}`;
  }

  /**
   * Derives high-level MediaType from standard MIME type.
   */
  getMediaTypeFromMime(mimeType: string): MediaType {
    const normalized = mimeType.toLowerCase().trim();
    if (normalized.startsWith('image/')) return 'image';
    if (normalized.startsWith('video/')) return 'video';
    if (normalized.startsWith('audio/')) return 'audio';
    return 'document';
  }

  /**
   * Generates a presigned direct upload URL.
   */
  generatePresignedUploadUrl(
    storageKey: string,
    mimeType: string,
    expiresInSeconds: number = 900 // 15 minutes
  ): PresignedUploadResult {
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000);
    const uploadUrl = `${this.endpoint}/${this.bucket}/${storageKey}`;

    return {
      uploadUrl,
      storageKey,
      headers: {
        'Content-Type': mimeType,
      },
      expiresAt,
    };
  }

  /**
   * Generates a public / CDN / S3 read URL for an asset.
   */
  getReadUrl(storageKey: string): string {
    return `${this.endpoint}/${this.bucket}/${storageKey}`;
  }
}

export const storageService = new StorageService();
