import { SearchDocument, SearchProvider, SearchQuery, SearchResult, SearchFacet, SearchResourceType } from '../types';

export class MongoSearchProvider implements SearchProvider {
  // In-memory backing for tests/runtime abstraction, backed by collection in full pipeline
  private documents = new Map<string, SearchDocument>();

  public async index(document: SearchDocument): Promise<void> {
    const key = `${document.organizationId}:${document.id}`;
    this.documents.set(key, document);
  }

  public async indexBatch(docs: SearchDocument[]): Promise<void> {
    for (const doc of docs) {
      await this.index(doc);
    }
  }

  public async delete(id: string, organizationId: string): Promise<void> {
    const key = `${organizationId}:${id}`;
    this.documents.delete(key);
  }

  public async search(query: SearchQuery): Promise<SearchResult> {
    const start = Date.now();
    const termLower = query.term.toLowerCase();

    // 1. Strictly filter by organizationId (prevent cross-tenant leakage)
    let matches = Array.from(this.documents.values()).filter(
      (doc) => doc.organizationId === query.organizationId
    );

    if (query.workspaceId) {
      matches = matches.filter((doc) => !doc.workspaceId || doc.workspaceId === query.workspaceId);
    }

    if (query.resourceTypes && query.resourceTypes.length > 0) {
      matches = matches.filter((doc) => query.resourceTypes!.includes(doc.resourceType));
    }

    if (query.providers && query.providers.length > 0) {
      matches = matches.filter((doc) => doc.provider && query.providers!.includes(doc.provider));
    }

    if (query.term && query.term.trim()) {
      matches = matches.filter(
        (doc) =>
          doc.title.toLowerCase().includes(termLower) ||
          doc.body.toLowerCase().includes(termLower) ||
          doc.tags?.some((t) => t.toLowerCase().includes(termLower))
      );
    }

    // 2. Compute facet counts across matching organization documents
    const facetMap = new Map<SearchResourceType, number>();
    for (const doc of matches) {
      facetMap.set(doc.resourceType, (facetMap.get(doc.resourceType) || 0) + 1);
    }

    const facets: SearchFacet[] = Array.from(facetMap.entries()).map(([resourceType, count]) => ({
      resourceType,
      count,
    }));

    const total = matches.length;
    const offset = query.offset || 0;
    const limit = query.limit || 20;
    const paginated = matches.slice(offset, offset + limit);

    return {
      documents: paginated,
      total,
      facets,
      tookMs: Date.now() - start,
    };
  }

  public clear(): void {
    this.documents.clear();
  }
}

export const defaultSearchProvider = new MongoSearchProvider();
