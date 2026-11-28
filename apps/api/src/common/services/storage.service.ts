import path from 'path';
import crypto from 'crypto';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { MediaType } from '@voxera/types';
import { config } from '../../config';

export interface PresignedUploadResult {
  uploadUrl: string;
  storageKey: string;
  headers: Record<string, string>;
  expiresAt: Date;
}

export interface StorageServiceOptions {
  s3Client?: S3Client | null;
}

/**
 * Browser PUTs cannot send AWS SDK v3 flexible checksum headers.
 * Signing those headers (the SDK default since 3.729) returns 403 from S3/R2/MinIO.
 */
export const BROWSER_S3_CLIENT_OPTIONS = {
  requestChecksumCalculation: 'WHEN_REQUIRED' as const,
  responseChecksumValidation: 'WHEN_REQUIRED' as const,
};

const PRESIGN_CHECKSUM_HEADERS = [
  'x-amz-checksum-crc32',
  'x-amz-checksum-crc32c',
  'x-amz-checksum-sha1',
  'x-amz-checksum-sha256',
  'x-amz-sdk-checksum-algorithm',
  'x-amz-checksum-algorithm',
];

export class StorageService {
  private readonly s3Client: S3Client | null = null;
  private readonly bucket: string;
  private readonly region: string;
  private readonly cdnUrl?: string;
  private readonly endpoint?: string;

  constructor(options?: StorageServiceOptions) {
    this.bucket = config.s3.bucket || 'voxera-media';
    this.region = config.s3.region || 'ap-south-1';
    this.cdnUrl = config.s3.cdnUrl ? config.s3.cdnUrl.replace(/\/+$/, '') : undefined;
    this.endpoint = config.s3.endpoint;

    if (options && 's3Client' in options) {
      this.s3Client = options.s3Client ?? null;
    } else if (config.s3.accessKeyId && config.s3.secretAccessKey) {
      this.s3Client = new S3Client({
        region: this.region,
        credentials: {
          accessKeyId: config.s3.accessKeyId,
          secretAccessKey: config.s3.secretAccessKey,
        },
        ...BROWSER_S3_CLIENT_OPTIONS,
        ...(this.endpoint ? { endpoint: this.endpoint, forcePathStyle: true } : {}),
      });
    }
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
   * Generates a presigned direct upload URL using AWS S3 SDK or fallback endpoint.
   */
  async generatePresignedUploadUrl(
    storageKey: string,
    mimeType: string,
    expiresInSeconds: number = 900 // 15 minutes
  ): Promise<PresignedUploadResult> {
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000);

    if (this.s3Client && this.bucket) {
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
        ContentType: mimeType,
      });

      const uploadUrl = await getSignedUrl(this.s3Client, command, {
        expiresIn: expiresInSeconds,
        signableHeaders: new Set(['host', 'content-type']),
        unsignableHeaders: new Set(PRESIGN_CHECKSUM_HEADERS),
      });

      return {
        uploadUrl,
        storageKey,
        headers: {
          'Content-Type': mimeType,
        },
        expiresAt,
      };
    }

    // Fallback if local MinIO or mock endpoint
    const base = this.endpoint || `https://${this.bucket}.s3.${this.region}.amazonaws.com`;
    const uploadUrl = `${base}/${this.bucket ? `${this.bucket}/` : ''}${storageKey}`;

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
   * Generates a fast CDN / S3 read URL for an asset.
   */
  isConfigured(): boolean {
    return Boolean(this.s3Client && this.bucket);
  }

  async uploadObject(
    storageKey: string,
    body: Buffer,
    contentType: string
  ): Promise<{ url: string; bytes: number }> {
    if (!this.s3Client || !this.bucket) {
      throw new Error('File storage is not configured.');
    }
    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
        Body: body,
        ContentType: contentType,
      })
    );
    return { url: this.getReadUrl(storageKey), bytes: body.length };
  }

  /** Reads an object's bytes (used to hand images to the in-browser editor without CORS). */
  async getObjectBytes(storageKey: string): Promise<{ body: Buffer; contentType: string | undefined }> {
    if (!this.s3Client || !this.bucket) throw new Error('File storage is not configured.');
    const result = await this.s3Client.send(new GetObjectCommand({ Bucket: this.bucket, Key: storageKey }));
    const bytes = await result.Body!.transformToByteArray();
    return { body: Buffer.from(bytes), contentType: result.ContentType };
  }

  /** Deletes objects in batches of 1000 (the S3 limit). Returns how many were removed. */
  async deleteObjects(storageKeys: string[]): Promise<number> {
    if (!this.s3Client || !this.bucket || storageKeys.length === 0) return 0;
    let deleted = 0;
    for (let i = 0; i < storageKeys.length; i += 1000) {
      const batch = storageKeys.slice(i, i + 1000);
      const result = await this.s3Client.send(
        new DeleteObjectsCommand({ Bucket: this.bucket, Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true } })
      );
      deleted += batch.length - (result.Errors?.length || 0);
    }
    return deleted;
  }

  getReadUrl(storageKey: string): string {
    if (this.cdnUrl) {
      return `${this.cdnUrl}/${storageKey}`;
    }

    if (this.endpoint) {
      return `${this.endpoint}/${this.bucket}/${storageKey}`;
    }

    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${storageKey}`;
  }

  async getSignedReadUrl(storageKey: string, expiresInSeconds: number = 3600): Promise<string> {
    if (this.cdnUrl) {
      return this.getReadUrl(storageKey);
    }

    if (this.s3Client && this.bucket) {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
      });
      return getSignedUrl(this.s3Client, command, { expiresIn: expiresInSeconds });
    }

    return this.getReadUrl(storageKey);
  }
}

export const storageService = new StorageService();
