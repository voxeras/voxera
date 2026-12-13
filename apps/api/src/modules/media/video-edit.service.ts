import { MediaAssetModel } from '@voxera/db/models/media-asset.model';
import { VideoEditJobModel, type IVideoEditJobDocument } from '@voxera/db/models/video-edit-job.model';
import { BadRequestError, NotFoundError } from '../../common/errors';
import { storageService } from '../../common/services/storage.service';
import { entitlementService } from '../billing/entitlement.service';

/** Limits that keep ffmpeg jobs cheap: source size, and length of the trimmed video. */
export const VIDEO_EDIT_LIMITS = { maxSourceBytes: 1024 * 1024 * 1024, maxOutputMs: 15 * 60_000, minOutputMs: 1000, maxAttempts: 3, lockMs: 15 * 60_000 };

type Scope = { organizationId: string; workspaceId: string };

function present(job: IVideoEditJobDocument, resultUrl?: string | null) {
  return {
    id: String(job._id),
    status: job.status,
    sourceAssetId: job.sourceAssetId,
    resultAssetId: job.resultAssetId,
    startMs: job.startMs,
    endMs: job.endMs,
    error: job.error,
    resultUrl: resultUrl ?? null,
  };
}

export class VideoEditService {
  /** Queue a trim of a video in the media library. The result is a new asset; the original is kept. */
  async requestTrim(scope: Scope, userId: string, mediaId: string, input: { startMs: number; endMs: number }) {
    const asset = await MediaAssetModel.findOne({ _id: mediaId, organizationId: scope.organizationId, workspaceId: scope.workspaceId, deletedAt: null });
    if (!asset) throw new NotFoundError('Media asset not found');
    if (asset.mediaType !== 'video') throw new BadRequestError('Only videos can be trimmed.');
    if (!storageService.isConfigured()) throw new BadRequestError('File storage is not configured.');
    if (asset.sizeBytes > VIDEO_EDIT_LIMITS.maxSourceBytes) throw new BadRequestError('Videos over 1 GB can’t be trimmed in Voxera yet.');
    const startMs = Math.max(0, Math.round(input.startMs));
    const endMs = Math.round(input.endMs);
    const length = endMs - startMs;
    if (!(length >= VIDEO_EDIT_LIMITS.minOutputMs)) throw new BadRequestError('Keep at least 1 second of video.');
    if (length > VIDEO_EDIT_LIMITS.maxOutputMs) throw new BadRequestError('A trimmed video can be at most 15 minutes long.');
    // The duration from processing isn't always known; the worker clamps to the real length.
    if (asset.durationSeconds && startMs >= asset.durationSeconds * 1000) throw new BadRequestError('The start is past the end of the video.');
    const pending = await VideoEditJobModel.countDocuments({ organizationId: scope.organizationId, status: { $in: ['queued', 'processing'] } });
    if (pending >= 5) throw new BadRequestError('Five videos are already being trimmed. Try again when one finishes.');
    // Reserve roughly the trimmed share of the original's size.
    const estimate = asset.durationSeconds ? Math.round((asset.sizeBytes * length) / (asset.durationSeconds * 1000)) : asset.sizeBytes;
    await entitlementService.assertStorage(scope.organizationId, Math.min(asset.sizeBytes, estimate));

    const base = asset.originalFilename.replace(/\.[^.]+$/, '') || 'video';
    const resultStorageKey = storageService.generateStorageKey(scope.organizationId, scope.workspaceId, `${base}-trimmed.mp4`);
    const job = await VideoEditJobModel.create({ ...scope, sourceAssetId: String(asset._id), resultStorageKey, startMs, endMs, createdBy: userId });
    return present(job);
  }

  async status(scope: Scope, jobId: string) {
    const job = await VideoEditJobModel.findOne({ _id: jobId, organizationId: scope.organizationId, workspaceId: scope.workspaceId });
    if (!job) throw new NotFoundError('Video edit not found');
    let result: Record<string, unknown> | null = null;
    if (job.resultAssetId) {
      const asset = await MediaAssetModel.findById(job.resultAssetId).lean();
      if (asset) result = { ...asset, url: storageService.getReadUrl(asset.storageKey) };
    }
    return { ...present(job, result ? String(result.url) : null), asset: result };
  }

  /**
   * Worker: take the oldest queued job (or one whose worker died), with signed URLs to read the
   * source and write the result. Returns null when there is nothing to do.
   */
  async claim() {
    const stale = new Date(Date.now() - VIDEO_EDIT_LIMITS.lockMs);
    const job = await VideoEditJobModel.findOneAndUpdate(
      {
        attempts: { $lt: VIDEO_EDIT_LIMITS.maxAttempts },
        $or: [{ status: 'queued' }, { status: 'processing', lockedAt: { $lt: stale } }],
      },
      { $set: { status: 'processing', lockedAt: new Date() }, $inc: { attempts: 1 } },
      { sort: { createdAt: 1 }, returnDocument: 'after' }
    );
    if (!job) {
      // Jobs that ran out of attempts while locked are failed, not left spinning.
      await VideoEditJobModel.updateMany(
        { status: 'processing', lockedAt: { $lt: stale }, attempts: { $gte: VIDEO_EDIT_LIMITS.maxAttempts } },
        { $set: { status: 'failed', error: 'The video couldn’t be processed. Try a shorter clip or upload it again.' } }
      );
      return null;
    }
    const source = await MediaAssetModel.findOne({ _id: job.sourceAssetId, organizationId: job.organizationId, deletedAt: null }).lean();
    if (!source) {
      await VideoEditJobModel.updateOne({ _id: job._id }, { $set: { status: 'failed', error: 'The original video was deleted.' } });
      return null;
    }
    const [sourceUrl, upload] = await Promise.all([
      storageService.getSignedReadUrl(source.storageKey, 3600),
      storageService.generatePresignedUploadUrl(job.resultStorageKey, 'video/mp4', 3600),
    ]);
    return {
      jobId: String(job._id),
      sourceUrl,
      sourceBytes: source.sizeBytes,
      uploadUrl: upload.uploadUrl,
      uploadHeaders: upload.headers,
      startMs: job.startMs,
      endMs: job.endMs,
      maxOutputMs: VIDEO_EDIT_LIMITS.maxOutputMs,
    };
  }

  /** Worker: report the outcome. On success the trimmed file becomes a new media asset. */
  async complete(jobId: string, input: { ok: boolean; sizeBytes?: number; durationMs?: number; width?: number; height?: number; checksum?: string; error?: string }) {
    const job = await VideoEditJobModel.findOne({ _id: jobId, status: 'processing' });
    if (!job) throw new NotFoundError('Video edit not found or already finished');
    if (!input.ok) {
      const retry = job.attempts < VIDEO_EDIT_LIMITS.maxAttempts && !/invalid|unsupported|no video/i.test(input.error || '');
      job.status = retry ? 'queued' : 'failed';
      job.error = (input.error || 'The video couldn’t be trimmed.').slice(0, 300);
      job.lockedAt = null;
      await job.save();
      return present(job);
    }
    const source = await MediaAssetModel.findById(job.sourceAssetId).lean();
    const base = (source?.originalFilename || 'video').replace(/\.[^.]+$/, '');
    const asset = await MediaAssetModel.create({
      organizationId: job.organizationId,
      workspaceId: job.workspaceId,
      storageProvider: 's3',
      storageKey: job.resultStorageKey,
      originalFilename: `${base}-trimmed.mp4`,
      mimeType: 'video/mp4',
      mediaType: 'video',
      sizeBytes: Math.max(0, Math.round(input.sizeBytes || 0)),
      checksum: input.checksum || `trim:${jobId}`,
      width: input.width ?? source?.width ?? null,
      height: input.height ?? source?.height ?? null,
      durationSeconds: input.durationMs ? Math.round(input.durationMs / 100) / 10 : (job.endMs - job.startMs) / 1000,
      metadata: { trimmedFrom: job.sourceAssetId, trim: { startMs: job.startMs, endMs: job.endMs } },
      processingStatus: 'ready',
      createdBy: job.createdBy,
    });
    job.status = 'done';
    job.resultAssetId = String(asset._id);
    job.error = null;
    job.lockedAt = null;
    await job.save();
    return present(job);
  }
}

export const videoEditService = new VideoEditService();
