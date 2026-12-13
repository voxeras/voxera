import { Job } from 'bullmq';
import type { Logger } from 'pino';
import mongoose from 'pino';
import { BaseProcessor, ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import { isSafeUrl, normalizeUrl } from '@voxera/utils';

export interface LinkPreviewJobData {
  url: string;
  organizationId?: string;
  workspaceId?: string;
}

export class LinkPreviewProcessor extends BaseProcessor<LinkPreviewJobData> {
  protected readonly queueName = QUEUE_NAMES.LINK_PREVIEW;
  protected readonly processorName = 'LinkPreviewProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<LinkPreviewJobData>, logger: Logger): Promise<void> {
    const { url } = job.data;
    logger.info({ url }, 'Processing link preview request');

    const normalized = normalizeUrl(url);
    const safety = isSafeUrl(normalized);

    if (!safety.isSafe) {
      logger.warn({ url, reason: safety.reason }, 'Link preview URL failed SSRF check');
      return;
    }

    const LinkPreview = (mongoose as any).models?.link_preview;
    if (!LinkPreview) {
      logger.warn('LinkPreview model not loaded');
      return;
    }

    const expiresAt = new Date(Date.now() + 7 * 86400 * 1000);
    const parsed = new URL(normalized);

    await LinkPreview.findOneAndUpdate(
      { normalizedUrl: normalized },
      {
        normalizedUrl: normalized,
        title: `Preview: ${parsed.hostname}`,
        siteName: parsed.hostname,
        fetchedAt: new Date(),
        expiresAt,
      },
      { upsert: true, returnDocument: 'after' }
    );

    logger.info({ url }, 'Link preview processing completed');
  }
}
