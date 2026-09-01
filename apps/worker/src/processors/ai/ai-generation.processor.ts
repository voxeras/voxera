import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import { defaultRegistry } from '@voxera/ai';

export interface AiGenerationJobPayload {
  organizationId: string;
  userId: string;
  feature: string;
  prompt: string;
  provider?: string;
  model?: string;
  options?: Record<string, unknown>;
}

export class AiGenerationProcessor extends BaseProcessor<AiGenerationJobPayload> {
  protected readonly queueName = QUEUE_NAMES.AI_GENERATION;
  protected readonly processorName = 'AiGenerationProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<AiGenerationJobPayload>, logger: Logger): Promise<void> {
    const { organizationId, userId, feature, prompt, provider, model } = job.data;
    logger.info({ organizationId, userId, feature, provider, model }, 'Processing background AI request');

    const aiProvider = defaultRegistry.resolve(provider);
    const result = await aiProvider.generateText(prompt, { model });

    logger.info(
      {
        provider: result.provider,
        model: result.model,
        tokens: result.usage.totalTokens,
        cost: result.usage.estimatedCostUsd,
      },
      'Background AI request completed successfully'
    );
  }
}
