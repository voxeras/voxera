import type { AccountCapabilities } from '../core/account.types';
import type { SocialProvider } from '../core/provider.types';
import { resolveAccountCapabilities } from '../core/provider.capabilities';

export interface ValidationIssue {
  code: string;
  field: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface ValidatePublicationInput {
  provider: SocialProvider;
  accountType?: string;
  capabilities?: AccountCapabilities;
  targetType?: string;
  content: {
    text: string;
    hashtags?: string[];
    linkUrl?: string | null;
  };
  mediaAssets?: Array<{
    id: string;
    mediaType: 'image' | 'video' | 'audio' | 'document';
    mimeType: string;
    sizeBytes?: number;
    durationSeconds?: number | null;
    width?: number | null;
    height?: number | null;
  }>;
  thread?: Array<{
    position: number;
    text: string;
    mediaAssetIds?: string[];
    providerOptions?: Record<string, unknown>;
  }>;
  providerOptions?: Record<string, unknown>;
}

export class PublicationValidator {
  /**
   * Centralized capability-driven validation for multi-platform publications.
   */
  static validate(input: ValidatePublicationInput): ValidationResult {
    const errors: ValidationIssue[] = [];
    const warnings: ValidationIssue[] = [];

    const capabilities =
      input.capabilities ||
      resolveAccountCapabilities(
        input.provider,
        (input.accountType || 'profile') as any
      );

    const text = input.content?.text || '';
    const hashtags = input.content?.hashtags || [];
    const formattedHashtags = hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ');
    const fullText = formattedHashtags ? `${text} ${formattedHashtags}`.trim() : text;

    const media = input.mediaAssets || [];
    const images = media.filter((m) => m.mediaType === 'image');
    const videos = media.filter((m) => m.mediaType === 'video');
    const thread = input.thread || [];
    const targetType = input.targetType || 'post';
    const options = input.providerOptions || {};

    // 1. Text length validation
    if (capabilities.maxTextLength && fullText.length > capabilities.maxTextLength) {
      errors.push({
        code: 'TEXT_LENGTH_EXCEEDED',
        field: 'content.text',
        message: `Content text length (${fullText.length}) exceeds ${input.provider} maximum of ${capabilities.maxTextLength} characters`,
        metadata: {
          currentLength: fullText.length,
          maxLength: capabilities.maxTextLength,
        },
      });
    }

    // 2. Media type and count validation
    if (images.length > 0 && !capabilities['content.image']) {
      errors.push({
        code: 'IMAGE_NOT_SUPPORTED',
        field: 'mediaAssetIds',
        message: `${input.provider} does not support image attachments for ${targetType}`,
      });
    }

    if (images.length > capabilities.maxImages) {
      errors.push({
        code: 'MEDIA_COUNT_EXCEEDED',
        field: 'mediaAssetIds',
        message: `Attached ${images.length} images, but ${input.provider} allows at most ${capabilities.maxImages} images`,
        metadata: { currentCount: images.length, maxCount: capabilities.maxImages },
      });
    }

    if (videos.length > 0 && !capabilities['content.video']) {
      errors.push({
        code: 'VIDEO_NOT_SUPPORTED',
        field: 'mediaAssetIds',
        message: `${input.provider} does not support video uploads`,
      });
    }

    if (videos.length > 1) {
      errors.push({
        code: 'VIDEO_COUNT_EXCEEDED',
        field: 'mediaAssetIds',
        message: `${input.provider} allows only 1 video per publication`,
        metadata: { videoCount: videos.length },
      });
    }

    for (const video of videos) {
      if (
        video.durationSeconds &&
        capabilities.maxVideoLengthSeconds &&
        video.durationSeconds > capabilities.maxVideoLengthSeconds
      ) {
        errors.push({
          code: 'VIDEO_DURATION_EXCEEDED',
          field: 'mediaAssetIds',
          message: `Video duration (${Math.round(video.durationSeconds)}s) exceeds ${input.provider} limit of ${capabilities.maxVideoLengthSeconds}s`,
          metadata: {
            durationSeconds: video.durationSeconds,
            maxDurationSeconds: capabilities.maxVideoLengthSeconds,
          },
        });
      }
    }

    if (
      media.length > 1 &&
      !capabilities['content.carousel'] &&
      input.provider !== 'x' &&
      input.provider !== 'threads'
    ) {
      errors.push({
        code: 'CAROUSEL_NOT_SUPPORTED',
        field: 'mediaAssetIds',
        message: `${input.provider} does not support multi-media carousels`,
      });
    }

    // 3. Supported MIME types check
    if (capabilities.supportedMediaTypes && capabilities.supportedMediaTypes.length > 0) {
      for (const item of media) {
        if (!capabilities.supportedMediaTypes.includes(item.mimeType)) {
          errors.push({
            code: 'UNSUPPORTED_MEDIA_FORMAT',
            field: 'mediaAssetIds',
            message: `MIME type '${item.mimeType}' is not supported by ${input.provider}`,
            metadata: {
              mimeType: item.mimeType,
              supportedMediaTypes: capabilities.supportedMediaTypes,
            },
          });
        }
      }
    }

    // 4. Thread validation
    if (thread.length > 0) {
      if (!capabilities['content.thread']) {
        errors.push({
          code: 'THREADS_NOT_SUPPORTED',
          field: 'thread',
          message: `${input.provider} does not support threaded multi-part publications`,
        });
      } else {
        if (thread.length > 25) {
          errors.push({
            code: 'THREAD_LIMIT_EXCEEDED',
            field: 'thread',
            message: `Thread contains ${thread.length} items; maximum allowed is 25`,
          });
        }

        thread.forEach((item, index) => {
          if (capabilities.maxTextLength && item.text.length > capabilities.maxTextLength) {
            errors.push({
              code: 'THREAD_ITEM_TEXT_LENGTH_EXCEEDED',
              field: `thread[${index}].text`,
              message: `Thread item #${item.position || index + 1} exceeds max text length of ${capabilities.maxTextLength}`,
            });
          }
        });
      }
    }

    // 5. Target type validation
    if ((targetType === 'reel' || targetType === 'short') && videos.length === 0) {
      errors.push({
        code: 'REEL_VIDEO_REQUIRED',
        field: 'mediaAssetIds',
        message: `${targetType.toUpperCase()} requires a video asset attachment`,
      });
    }

    if (targetType === 'story' && media.length === 0) {
      errors.push({
        code: 'STORY_MEDIA_REQUIRED',
        field: 'mediaAssetIds',
        message: 'Story publications require at least one image or video attachment',
      });
    }

    // 6. Provider-Specific Mandatory Field Rules
    if (input.provider === 'pinterest') {
      if (media.length === 0 && !input.content?.linkUrl) {
        errors.push({
          code: 'PINTEREST_MEDIA_REQUIRED',
          field: 'mediaAssetIds',
          message: 'Pinterest pins require an image or video asset',
        });
      }
      if (!options.boardId) {
        errors.push({
          code: 'PINTEREST_BOARD_REQUIRED',
          field: 'providerOptions.boardId',
          message: 'Pinterest publications require a destination boardId',
        });
      }
    }

    if (input.provider === 'youtube') {
      if (videos.length === 0 && targetType !== 'post' && targetType !== 'community') {
        errors.push({
          code: 'YOUTUBE_VIDEO_REQUIRED',
          field: 'mediaAssetIds',
          message: 'YouTube publications require a video asset',
        });
      }
      if (!options.title && !text) {
        errors.push({
          code: 'YOUTUBE_TITLE_REQUIRED',
          field: 'providerOptions.title',
          message: 'YouTube publications require a video title',
        });
      }
    }

    if (input.provider === 'tiktok') {
      if (videos.length === 0) {
        errors.push({
          code: 'TIKTOK_VIDEO_REQUIRED',
          field: 'mediaAssetIds',
          message: 'TikTok publications require a video asset',
        });
      }
    }

    if (input.provider === 'reddit' && !options.subreddit) {
      errors.push({
        code: 'REDDIT_SUBREDDIT_REQUIRED',
        field: 'providerOptions.subreddit',
        message: 'Reddit publications require a subreddit',
      });
    }

    if (input.provider === 'google_business' && options.topicType === 'EVENT' && !options.eventStart) {
      errors.push({
        code: 'GOOGLE_BUSINESS_EVENT_DATE_REQUIRED',
        field: 'providerOptions.eventStart',
        message: 'An event post needs a start date',
      });
    }

    // 7. Non-blocking Warnings
    if (input.provider === 'meta' && input.accountType?.includes('instagram') && input.content?.linkUrl) {
      warnings.push({
        code: 'INSTAGRAM_LINK_NOT_CLICKABLE',
        field: 'content.linkUrl',
        message: 'Links in Instagram post captions are not clickable for followers',
      });
    }

    if (hashtags.length > 30) {
      warnings.push({
        code: 'HIGH_HASHTAG_COUNT',
        field: 'content.hashtags',
        message: `High hashtag count (${hashtags.length}). Most platforms recommend under 10 hashtags for better engagement`,
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }
}
