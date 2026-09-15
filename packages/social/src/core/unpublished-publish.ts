import type { PublishResult } from './publishing.types';

/** Honest failure for networks that are not live yet. Never invent provider IDs. */
export function unpublishedPublishResult(provider: string): PublishResult {
  return {
    success: false,
    providerPublicationId: null,
    providerPublicationUrl: null,
    error: {
      code: 'PUBLISH_NOT_IMPLEMENTED',
      message: `${provider} publishing is not implemented. Connect a Facebook Page or Instagram Professional account to publish.`,
      category: 'permanent',
    },
  };
}
