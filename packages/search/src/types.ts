export type SearchResourceType =
  | 'content'
  | 'media'
  | 'publication'
  | 'conversation'
  | 'user'
  | 'organization'
  | 'workspace'
  | 'report'
  | 'automation'
  | 'listening_query'
  | 'audit_log';

export interface SearchDocument {
  id: string;
  resourceType: SearchResourceType;
  organizationId: string;
  workspaceId?: string;
  title: string;
  body: string;
  tags?: string[];
  provider?: string;
  authorId?: string;
  status?: string;
  url?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface SearchQuery {
  term: string;
  organizationId: string;
  workspaceId?: string;
  resourceTypes?: SearchResourceType[];
  providers?: string[];
  tags?: string[];
  startDate?: Date;
  endDate?: Date;
  offset?: number;
  limit?: number;
}

export interface SearchFacet {
  resourceType: SearchResourceType;
  count: number;
}

export interface SearchResult {
  documents: SearchDocument[];
  total: number;
  facets: SearchFacet[];
  tookMs: number;
}

export interface SearchProvider {
  index(document: SearchDocument): Promise<void>;
  indexBatch(documents: SearchDocument[]): Promise<void>;
  delete(id: string, organizationId: string): Promise<void>;
  search(query: SearchQuery): Promise<SearchResult>;
}
