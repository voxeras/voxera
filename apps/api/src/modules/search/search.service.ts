import { ContentItemModel } from '../../database/models/content-item.model';
import { PublicationModel } from '../../database/models/publication.model';
import { MediaAssetModel } from '../../database/models/media-asset.model';
import { SocialConversationModel } from '../../database/models/social-conversation.model';
import { defaultSearchProvider, SearchQuery, SearchResult } from '@voxera/search';

export interface SearchResultItem {
  id: string;
  type: 'content' | 'media' | 'social_account' | 'publication' | 'team' | 'conversation';
  title: string;
  subtitle?: string;
  url: string;
  badge?: string;
}

export class SearchService {
  /**
   * Fast quick-search query across active resources.
   */
  public async search(
    organizationId: string,
    workspaceId: string,
    query: { q: string; category?: string }
  ): Promise<SearchResultItem[]> {
    const q = (query.q || '').trim();
    if (!q) return [];

    const regex = new RegExp(q, 'i');
    const results: SearchResultItem[] = [];

    // Search Content Items
    if (!query.category || query.category === 'all' || query.category === 'content') {
      const contents = await ContentItemModel.find({
        organizationId,
        workspaceId,
        title: { $regex: regex },
        deletedAt: null,
      }).limit(5);

      for (const item of contents) {
        results.push({
          id: item._id.toString(),
          type: 'content',
          title: item.title,
          subtitle: `Format: ${item.contentType}`,
          url: `/app/content/${item._id.toString()}`,
          badge: item.status,
        });
      }
    }

    // Search Publications
    if (!query.category || query.category === 'all' || query.category === 'publication') {
      const pubs = await PublicationModel.find({
        organizationId,
        workspaceId,
        'content.text': { $regex: regex },
        deletedAt: null,
      }).limit(5);

      for (const pub of pubs) {
        results.push({
          id: pub._id.toString(),
          type: 'publication',
          title: pub.content.text.slice(0, 50) || 'Scheduled Post',
          subtitle: `Platform: ${pub.provider}`,
          url: `/app/publishing`,
          badge: pub.status,
        });
      }
    }

    // Search Media Assets
    if (!query.category || query.category === 'all' || query.category === 'media') {
      const media = await MediaAssetModel.find({
        organizationId,
        workspaceId,
        originalFilename: { $regex: regex },
        deletedAt: null,
      }).limit(5);

      for (const m of media) {
        results.push({
          id: m._id.toString(),
          type: 'media',
          title: m.originalFilename,
          subtitle: `${m.mediaType} (${(m.sizeBytes / 1024 / 1024).toFixed(1)} MB)`,
          url: `/app/media/${m._id.toString()}`,
          badge: m.processingStatus,
        });
      }
    }

    // Search Conversations
    if (!query.category || query.category === 'all' || query.category === 'conversation') {
      const convs = await SocialConversationModel.find({
        organizationId,
        workspaceId,
        $or: [
          { 'customer.name': { $regex: regex } },
          { 'customer.handle': { $regex: regex } },
          { lastMessageText: { $regex: regex } },
        ],
        deletedAt: null,
      }).limit(5);

      for (const conv of convs) {
        results.push({
          id: conv._id.toString(),
          type: 'conversation',
          title: conv.customer.name,
          subtitle: `${conv.customer.handle}: ${conv.lastMessageText.slice(0, 40)}...`,
          url: `/app/inbox/${conv._id.toString()}`,
          badge: conv.status,
        });
      }
    }

    return results;
  }

  /**
   * Phase 10 Enterprise Full-Text & Faceted Search across all resources.
   */
  public async advancedSearch(query: SearchQuery): Promise<SearchResult> {
    return defaultSearchProvider.search(query);
  }
}

export const searchService = new SearchService();
