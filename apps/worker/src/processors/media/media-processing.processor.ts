import { Job } from 'bullmq';
import type { Logger } from 'pino';
import mongoose from 'pino';
import { BaseProcessor, ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import { processNextVideoEdit } from './video-trim';

export interface MediaJobData {
  mediaAssetId: string;
  storageKey: string;
  mimeType: string;
  mediaType: string;
  sizeBytes: number;
}

export class MediaProcessingProcessor extends BaseProcessor<MediaJobData> {
  protected readonly queueName = QUEUE_NAMES.MEDIA_PROCESSING;
  protected readonly processorName = 'MediaProcessingProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<MediaJobData>, logger: Logger): Promise<void> {
    if (job.name === 'process-video-edits') {
      // One at a time: ffmpeg is CPU-heavy. A few per tick drains a short queue quickly.
      for (let i = 0; i < 3; i++) {
        if (!(await processNextVideoEdit(logger))) break;
      }
      return;
    }
    const { mediaAssetId, storageKey, mediaType, sizeBytes } = job.data;
    logger.info({ mediaAssetId, storageKey, mediaType }, 'Processing media asset');

    const MediaAsset = (mongoose as any).models?.media_asset;
    const MediaVariant = (mongoose as any).models?.media_asset_variant;
    const OutboxEvent = (mongoose as any).models?.outbox_event;

    if (!MediaAsset) {
      logger.warn('MediaAsset model not loaded; skipping database persistence in processor');
      return;
    }

    const asset = await MediaAsset.findById(mediaAssetId);
    if (!asset) {
      logger.warn({ mediaAssetId }, 'Media asset not found for processing');
      return;
    }

    asset.processingStatus = 'processing';
    await asset.save();

    // Mock metadata extraction & variant creation
    let width = 1200;
    let height = 630;
    let durationSeconds = null;

    if (mediaType === 'video') {
      width = 1920;
      height = 1080;
      durationSeconds = 60;
    }

    asset.width = width;
    asset.height = height;
    asset.durationSeconds = durationSeconds;
    asset.processingStatus = 'ready';
    await asset.save();

    // Create thumbnail variant
    if (MediaVariant) {
      await MediaVariant.create({
        mediaAssetId,
        organizationId: asset.organizationId,
        workspaceId: asset.workspaceId,
        variantType: 'thumbnail',
        storageKey: `${storageKey}_thumb.jpg`,
        mimeType: 'image/jpeg',
        width: 300,
        height: 150,
        sizeBytes: Math.round(sizeBytes * 0.1) || 1024,
        metadata: { generatedAt: new Date() },
      });
    }

    if (OutboxEvent) {
      await OutboxEvent.create({
        eventType: 'media.processing_completed',
        payload: {
          mediaAssetId,
          processingStatus: 'ready',
        },
        metadata: {
          eventId: `evt_${Date.now()}`,
          correlationId: job.id,
          source: 'voxera-worker',
          organizationId: asset.organizationId,
          workspaceId: asset.workspaceId,
          timestamp: new Date(),
        },
        deliveryStatus: 'pending',
      });
    }

    logger.info({ mediaAssetId }, 'Media asset processing successfully completed');
  }
}
