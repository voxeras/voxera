/** Creator discovery through a data vendor (Modash today). */
export type CreatorNetwork = 'instagram' | 'tiktok' | 'youtube';
export const CREATOR_NETWORKS: CreatorNetwork[] = ['instagram', 'tiktok', 'youtube'];

export interface CreatorSearchFilters {
  network: CreatorNetwork;
  /** Words or #hashtags creators post about. */
  keywords?: string;
  followersMin?: number;
  followersMax?: number;
  /** Minimum engagement rate, 0–1 (0.02 = 2%). */
  engagementRateMin?: number;
  /** Vendor location ids (from the location lookup). */
  creatorLocationIds?: number[];
  audienceLocationIds?: number[];
  /** Two-letter language code of the creator's posts. */
  language?: string;
  /** Hide accounts with low audience credibility (likely fake followers). */
  credibilityMin?: number;
  page?: number;
}

export interface CreatorSummary {
  externalId: string;
  network: CreatorNetwork;
  username: string;
  fullName: string;
  url: string | null;
  picture: string | null;
  followers: number;
  engagementRate: number | null;
  engagements: number | null;
}

export interface CreatorProfile extends CreatorSummary {
  bio: string;
  country: string | null;
  averageLikes: number | null;
  averageViews: number | null;
  audience: {
    /** Share of real, active followers, 0–1. */
    credibility: number | null;
    topCountries: Array<{ code: string; name: string; share: number }>;
    genders: Array<{ gender: string; share: number }>;
    ages: Array<{ range: string; share: number }>;
  };
}

export interface CreatorSearchResult {
  creators: CreatorSummary[];
  total: number;
  page: number;
}

export interface CreatorLocation {
  id: number;
  name: string;
}

export interface CreatorDataProvider {
  vendorId: string;
  search(filters: CreatorSearchFilters, key: string, fetchImpl?: typeof fetch): Promise<CreatorSearchResult>;
  profile(network: CreatorNetwork, externalId: string, key: string, fetchImpl?: typeof fetch): Promise<CreatorProfile>;
  locations(network: CreatorNetwork, query: string, key: string, fetchImpl?: typeof fetch): Promise<CreatorLocation[]>;
}

export class CreatorDataError extends Error {
  constructor(message: string, readonly status: number, readonly retryable: boolean) {
    super(message);
  }
}
