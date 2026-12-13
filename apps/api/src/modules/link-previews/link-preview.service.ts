import { LinkPreviewModel, ILinkPreviewDocument } from '@voxera/db/models/link-preview.model';
import { OutboxEventModel } from '@voxera/db/models/outbox-event.model';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { NotFoundError } from '../../common/errors/not-found-error';
import { normalizeUrl, isSafeUrl } from '@voxera/utils';
import { EVENT_TYPES } from '@voxera/constants';
import type { TenantContext } from '@voxera/types';
import { v4 as uuidv4 } from 'uuid';

export class LinkPreviewService {
  /**
   * Retrieves or asynchronously fetches and parses OpenGraph metadata with SSRF protection.
   */
  async getLinkPreview(
    urlString: string,
    tenantContext?: TenantContext
  ): Promise<ILinkPreviewDocument> {
    const normalized = normalizeUrl(urlString);

    const safety = isSafeUrl(normalized);
    if (!safety.isSafe) {
      throw new BadRequestError(`Cannot fetch link preview: ${safety.reason || 'Unsafe target URL'}`);
    }

    // Check cache
    const cached = await LinkPreviewModel.findOne({
      normalizedUrl: normalized,
      expiresAt: { $gt: new Date() },
    });

    if (cached) {
      return cached;
    }

    // Safe Fetch with timeout
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);

      const response = await fetch(normalized, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'VoxeraBot/1.0 (+https://voxera.io)',
          Accept: 'text/html,application/xhtml+xml',
        },
        redirect: 'follow',
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new BadRequestError(`HTTP error fetching URL: ${response.status}`);
      }

      const html = await response.text();
      const meta = this.parseOpenGraph(html, normalized);

      const expiresAt = new Date(Date.now() + 7 * 86400 * 1000); // 7 days cache

      const preview = await LinkPreviewModel.findOneAndUpdate(
        { normalizedUrl: normalized },
        {
          normalizedUrl: normalized,
          title: meta.title || null,
          description: meta.description || null,
          imageUrl: meta.imageUrl || null,
          siteName: meta.siteName || null,
          metadata: meta.metadata || {},
          fetchedAt: new Date(),
          expiresAt,
        },
        { upsert: true, returnDocument: 'after' }
      );

      if (tenantContext) {
        await OutboxEventModel.create({
          eventType: EVENT_TYPES.LINK_PREVIEW.COMPLETED,
          payload: {
            linkPreviewId: preview._id.toString(),
            url: normalized,
          },
          metadata: {
            eventId: uuidv4(),
            correlationId: tenantContext.requestId,
            causationId: null,
            source: 'voxera-api',
            organizationId: tenantContext.organizationId,
            workspaceId: tenantContext.workspaceId || undefined,
            userId: tenantContext.userId,
            timestamp: new Date(),
          },
          deliveryStatus: 'pending',
        });
      }

      return preview;
    } catch (error: any) {
      // Create fallback minimal cached entry so failure is not repeatedly hammered
      const expiresAt = new Date(Date.now() + 3600 * 1000); // 1 hour retry
      const parsedUrl = new URL(normalized);

      return LinkPreviewModel.findOneAndUpdate(
        { normalizedUrl: normalized },
        {
          normalizedUrl: normalized,
          title: parsedUrl.hostname,
          description: null,
          imageUrl: null,
          siteName: parsedUrl.hostname,
          metadata: { error: error.message },
          fetchedAt: new Date(),
          expiresAt,
        },
        { upsert: true, returnDocument: 'after' }
      );
    }
  }

  /**
   * Retrieves single link preview by ID.
   */
  async getById(previewId: string): Promise<ILinkPreviewDocument> {
    const preview = await LinkPreviewModel.findById(previewId);
    if (!preview) {
      throw new NotFoundError('Link preview not found');
    }
    return preview;
  }

  /**
   * Parses basic OpenGraph and standard HTML metadata tags.
   */
  private parseOpenGraph(html: string, originalUrl: string) {
    const getMeta = (prop: string) => {
      const match =
        html.match(new RegExp(`<meta\\s+property=["']${prop}["']\\s+content=["'](.*?)["']`, 'i')) ||
        html.match(new RegExp(`<meta\\s+content=["'](.*?)["']\\s+property=["']${prop}["']`, 'i')) ||
        html.match(new RegExp(`<meta\\s+name=["']${prop}["']\\s+content=["'](.*?)["']`, 'i')) ||
        html.match(new RegExp(`<meta\\s+content=["'](.*?)["']\\s+name=["']${prop}["']`, 'i'));
      return match ? match[1] : null;
    };

    const titleMatch = html.match(/<title>(.*?)<\/title>/i);
    const title = getMeta('og:title') || getMeta('twitter:title') || (titleMatch ? titleMatch[1] : null);
    const description = getMeta('og:description') || getMeta('description') || getMeta('twitter:description');
    const imageUrl = getMeta('og:image') || getMeta('twitter:image');
    const siteName = getMeta('og:site_name') || new URL(originalUrl).hostname;

    return {
      title,
      description,
      imageUrl,
      siteName,
      metadata: {
        ogType: getMeta('og:type'),
      },
    };
  }
}

export const linkPreviewService = new LinkPreviewService();
