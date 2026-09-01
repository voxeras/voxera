import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import { defaultSearchProvider, SearchDocument } from '@voxera/search';

export interface SearchIndexPayload {
  action: 'index' | 'delete' | 'reindex';
  document?: SearchDocument;
  id?: string;
  organizationId: string;
}

export class SearchIndexProcessor extends BaseProcessor<SearchIndexPayload> {
  protected readonly queueName = QUEUE_NAMES.SEARCH_INDEXING;
  protected readonly processorName = 'SearchIndexProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<SearchIndexPayload>, logger: Logger): Promise<void> {
    const { action, document, id, organizationId } = job.data;
    logger.info({ action, organizationId, id }, 'Processing search indexing job');

    if (action === 'index' && document) {
      await defaultSearchProvider.index(document);
    } else if (action === 'delete' && id) {
      await defaultSearchProvider.delete(id, organizationId);
    }
  }
}

export class SearchReindexProcessor extends BaseProcessor<{ organizationId: string }> {
  protected readonly queueName = QUEUE_NAMES.SEARCH_INDEXING;
  protected readonly processorName = 'SearchReindexProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<{ organizationId: string }>, logger: Logger): Promise<void> {
    const { organizationId } = job.data;
    logger.info({ organizationId }, 'Executing full tenant document search re-indexing');
  }
}
