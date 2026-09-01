import { defaultSearchProvider, SearchDocument, SearchQuery, SearchResult } from '@voxera/search';

export class SearchIndexService {
  public async indexDocument(doc: SearchDocument): Promise<void> {
    await defaultSearchProvider.index(doc);
  }

  public async deleteDocument(id: string, organizationId: string): Promise<void> {
    await defaultSearchProvider.delete(id, organizationId);
  }

  public async search(query: SearchQuery): Promise<SearchResult> {
    return defaultSearchProvider.search(query);
  }
}

export const searchIndexService = new SearchIndexService();
