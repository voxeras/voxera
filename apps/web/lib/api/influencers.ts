import { apiClient } from './client';

export const INFLUENCER_STAGES = ['prospect', 'contacted', 'negotiating', 'active', 'past', 'declined'] as const;
export const COLLAB_STATUSES = ['briefed', 'accepted', 'content_submitted', 'approved', 'published', 'paid', 'cancelled'] as const;

export interface Influencer {
  _id: string;
  name: string;
  email?: string;
  country?: string;
  handles: Array<{ provider: string; handle: string; url?: string; followers?: number }>;
  niches: string[];
  stage: (typeof INFLUENCER_STAGES)[number];
  rate?: { amount: number; currency: string; per: string };
  notes?: string;
}

export interface Collaboration {
  _id: string;
  title: string;
  campaignSlug: string;
  brief: { deliverables: string; guidelines?: string; dueDate?: string };
  status: (typeof COLLAB_STATUSES)[number];
  fee?: { amount: number; currency: string };
  trackedUrl: string;
  promoCode?: string;
  promoRedemptions?: number;
  contentUrls: string[];
  results?: { clicks: number; sessions: number | null; conversions: number | null; revenue: number | null };
}

export interface InfluencerReportRow {
  influencerId: string;
  name: string;
  handle: string;
  collaborations: number;
  spend: number;
  clicks: number;
  sessions: number | null;
  conversions: number | null;
  revenue: number | null;
  costPerClick: number | null;
  roi: number | null;
  promoRedemptions: number;
}

export type CreatorNetwork = 'instagram' | 'tiktok' | 'youtube';

export interface CreatorSummary {
  externalId: string;
  network: CreatorNetwork;
  username: string;
  fullName: string;
  url: string | null;
  picture: string | null;
  followers: number;
  engagementRate: number | null;
}

export interface CreatorProfile extends CreatorSummary {
  bio: string;
  country: string | null;
  audience: {
    credibility: number | null;
    topCountries: Array<{ code: string; name: string; share: number }>;
    genders: Array<{ gender: string; share: number }>;
    ages: Array<{ range: string; share: number }>;
  };
  cached: boolean;
}

export interface DiscoveryStatus {
  available: boolean;
  searches: { used: number; limit: number | null };
  reports: { used: number; limit: number | null };
}

export interface CreatorSearchFilters {
  network: CreatorNetwork;
  keywords?: string;
  followersMin?: number;
  followersMax?: number;
  engagementRateMin?: number;
  creatorLocationIds?: number[];
  audienceLocationIds?: number[];
  credibilityMin?: number;
  page?: number;
}

export const discoveryApi = {
  status: () => apiClient.get<DiscoveryStatus>('/api/v1/influencers/discover/status'),
  search: (filters: CreatorSearchFilters) => apiClient.post<{ creators: CreatorSummary[]; total: number; page: number; cached: boolean }>('/api/v1/influencers/discover/search', filters),
  locations: (network: CreatorNetwork, q: string) => apiClient.get<Array<{ id: number; name: string }>>('/api/v1/influencers/discover/locations', { params: { network, q } }),
  profile: (network: CreatorNetwork, externalId: string) => apiClient.get<CreatorProfile>(`/api/v1/influencers/discover/profile/${network}/${encodeURIComponent(externalId)}`),
  add: (network: CreatorNetwork, externalId: string) => apiClient.post<{ influencer: Influencer; created: boolean }>('/api/v1/influencers/discover/add', { network, externalId }),
};

export const influencersApi = {
  list: (params: { stage?: string; q?: string } = {}) => apiClient.get<Influencer[]>('/api/v1/influencers', { params }),
  create: (body: Partial<Influencer>) => apiClient.post<Influencer>('/api/v1/influencers', body),
  update: (id: string, body: Partial<Influencer>) => apiClient.patch<Influencer>(`/api/v1/influencers/${id}`, body),
  remove: (id: string) => apiClient.delete(`/api/v1/influencers/${id}`),
  collaborations: (id: string) => apiClient.get<{ ga4Connected: boolean; collaborations: Collaboration[] }>(`/api/v1/influencers/${id}/collaborations`),
  createCollaboration: (id: string, body: Record<string, unknown>) => apiClient.post<Collaboration>(`/api/v1/influencers/${id}/collaborations`, body),
  updateCollaboration: (collabId: string, body: Record<string, unknown>) => apiClient.patch<Collaboration>(`/api/v1/influencers/collaborations/${collabId}`, body),
  report: () => apiClient.get<{ ga4Connected: boolean; rows: InfluencerReportRow[] }>('/api/v1/influencers/report'),
};
