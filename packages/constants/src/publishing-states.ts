import type {
  PublicationStatus,
  PublicationTargetType,
  ContentItemType,
  ContentItemStatus,
  MediaType,
  MediaProcessingStatus,
  MediaVariantType,
  ApprovalRequestStatus,
  ApprovalActionType,
  DispatchState,
  PublishAttemptStatus,
  PublishErrorCategory,
} from '@voxera/types';

export const CONTENT_ITEM_TYPES: ContentItemType[] = [
  'post',
  'campaign',
  'draft',
  'template',
];

export const CONTENT_ITEM_STATUSES: ContentItemStatus[] = [
  'draft',
  'in_review',
  'changes_requested',
  'approved',
  'ready',
  'archived',
  'deleted',
];

/** Explicit state transition map for Content Items */
export const CONTENT_STATUS_TRANSITIONS: Record<ContentItemStatus, ContentItemStatus[]> = {
  draft: ['in_review', 'archived', 'deleted'],
  in_review: ['approved', 'changes_requested', 'draft', 'deleted'],
  changes_requested: ['draft', 'in_review', 'deleted'],
  approved: ['ready', 'in_review', 'draft', 'archived', 'deleted'],
  ready: ['archived', 'draft', 'in_review', 'deleted'],
  archived: ['draft', 'deleted'],
  deleted: ['draft'], // restore to draft allowed
};

export function isValidContentStatusTransition(
  from: ContentItemStatus,
  to: ContentItemStatus
): boolean {
  if (from === to) return true;
  return CONTENT_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export const PUBLICATION_STATUSES: PublicationStatus[] = [
  'draft',
  'validating',
  'valid',
  'invalid',
  'pending_approval',
  'changes_requested',
  'approved',
  'ready',
  'scheduled',
  'paused',
  'publishing',
  'published',
  'failed',
  'retrying',
  'cancelled',
  'archived',
];

/** Authoritative state transition map for Publications */
export const PUBLICATION_STATUS_TRANSITIONS: Record<PublicationStatus, PublicationStatus[]> = {
  draft: ['validating', 'valid', 'invalid', 'pending_approval', 'ready', 'archived', 'cancelled'],
  validating: ['valid', 'invalid', 'draft'],
  valid: ['ready', 'pending_approval', 'scheduled', 'publishing', 'draft', 'archived', 'cancelled'],
  invalid: ['draft', 'validating', 'archived', 'cancelled'],
  pending_approval: ['approved', 'changes_requested', 'draft', 'cancelled'],
  changes_requested: ['draft', 'pending_approval', 'cancelled'],
  approved: ['ready', 'scheduled', 'publishing', 'draft', 'archived', 'cancelled'],
  ready: ['scheduled', 'publishing', 'draft', 'archived', 'cancelled'],
  scheduled: ['paused', 'publishing', 'ready', 'cancelled', 'draft'],
  paused: ['scheduled', 'cancelled'],
  publishing: ['published', 'failed', 'retrying', 'cancelled'],
  retrying: ['publishing', 'failed', 'cancelled'],
  published: ['archived'],
  failed: ['retrying', 'ready', 'draft', 'archived'],
  cancelled: ['ready', 'draft', 'archived', 'scheduled'],
  archived: ['draft'],
};

export function isValidPublicationStatusTransition(
  from: PublicationStatus,
  to: PublicationStatus
): boolean {
  if (from === to) return true;
  return PUBLICATION_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export const DISPATCH_STATES: DispatchState[] = [
  'pending',
  'claimed',
  'queued',
  'processing',
  'completed',
  'failed',
];

export const PUBLISH_ATTEMPT_STATUSES: PublishAttemptStatus[] = [
  'queued',
  'claimed',
  'processing',
  'provider_accepted',
  'published',
  'failed',
  'retry_scheduled',
  'cancelled',
  'unknown',
  'partial_success',
];

export const PUBLISH_ERROR_CATEGORIES: PublishErrorCategory[] = [
  'transient',
  'rate_limited',
  'credential',
  'validation',
  'provider_rejected',
  'media',
  'network_uncertain',
  'permanent',
  'internal',
];

export const PUBLICATION_TARGET_TYPES: PublicationTargetType[] = [
  'post',
  'reel',
  'story',
  'thread',
  'carousel',
  'short',
  'pin',
  'video',
  'article',
];

export const MEDIA_TYPES: MediaType[] = ['image', 'video', 'audio', 'document'];

export const MEDIA_PROCESSING_STATUSES: MediaProcessingStatus[] = [
  'uploading',
  'uploaded',
  'processing',
  'ready',
  'failed',
  'deleted',
];

export const MEDIA_VARIANT_TYPES: MediaVariantType[] = [
  'thumbnail',
  'preview',
  'optimized',
  'provider_specific',
];

export const APPROVAL_REQUEST_STATUSES: ApprovalRequestStatus[] = [
  'pending',
  'approved',
  'rejected',
  'changes_requested',
  'cancelled',
  'superseded',
];

export const APPROVAL_ACTIONS: ApprovalActionType[] = [
  'approved',
  'rejected',
  'changes_requested',
  'cancelled',
];

export const isPrePublish = (status: PublicationStatus): boolean => {
  return [
    'draft',
    'validating',
    'valid',
    'pending_approval',
    'approved',
    'ready',
    'scheduled',
  ].includes(status);
};

export const isTerminal = (status: PublicationStatus): boolean => {
  return ['published', 'failed', 'cancelled'].includes(status);
};
