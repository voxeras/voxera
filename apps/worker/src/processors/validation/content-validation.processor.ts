import { Job } from 'bullmq';
import type { Logger } from 'pino';
import mongoose from 'pino';
import { BaseProcessor, ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import { PublicationValidator } from '@voxera/social';

export interface ContentValidationJobData {
  publicationId?: string;
  contentItemId?: string;
  organizationId: string;
}

export class ContentValidationProcessor extends BaseProcessor<ContentValidationJobData> {
  protected readonly queueName = QUEUE_NAMES.CONTENT_VALIDATION;
  protected readonly processorName = 'ContentValidationProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<ContentValidationJobData>, logger: Logger): Promise<void> {
    const { publicationId } = job.data;
    logger.info({ publicationId }, 'Processing background content validation');

    const Publication = (mongoose as any).models?.publication;
    const SocialAccount = (mongoose as any).models?.social_provider_account;

    if (!Publication || !publicationId) return;

    const pub = await Publication.findById(publicationId);
    if (!pub) return;

    const account = SocialAccount ? await SocialAccount.findById(pub.socialProviderAccountId) : null;

    const result = PublicationValidator.validate({
      provider: pub.provider,
      accountType: account?.providerAccountType,
      capabilities: account?.capabilities,
      targetType: pub.targetType,
      content: {
        text: pub.content?.text || '',
        hashtags: pub.content?.hashtags || [],
        linkUrl: pub.content?.linkUrl,
      },
      thread: pub.thread || [],
      providerOptions: pub.providerOptions || {},
    });

    pub.validation = {
      isValid: result.valid,
      validatedAt: new Date(),
      errors: result.errors,
      warnings: result.warnings,
    };
    pub.status = result.valid ? 'valid' : 'invalid';
    await pub.save();

    logger.info({ publicationId, valid: result.valid }, 'Background validation completed');
  }
}
