import { apiClient } from './client';

export interface Review {
  _id: string;
  socialProviderAccountId: string;
  provider: 'google_business' | 'facebook' | 'trustpilot' | 'yelp';
  rating: number | null;
  recommendation: 'positive' | 'negative' | null;
  text: string;
  authorName: string;
  authorAvatarUrl: string | null;
  reviewedAt: string;
  reply: { text: string; at: string; byUserId: string | null; source: 'voxera' | 'platform' } | null;
  url?: string | null;
}

export interface ReviewSource {
  id: string;
  provider: 'trustpilot' | 'yelp';
  name: string;
  url: string | null;
  status: 'active' | 'needs_reconnect';
  lastSyncedAt: string | null;
  lastError: string | null;
}

export const REVIEW_PROVIDER_LABEL: Record<string, string> = { google_business: 'Google', facebook: 'Facebook', trustpilot: 'Trustpilot', yelp: 'Yelp' };

export interface ReviewAccount {
  id: string;
  provider: string;
  name: string;
  avatar: string | null;
}

export interface ReviewSummary {
  sinceDays: number;
  total: number;
  averageRating: number | null;
  distribution: Array<{ stars: number; count: number }>;
  recommendRate: number | null;
  responseRate: number | null;
  medianResponseHours: number | null;
  needsReply: number;
  lowRatingsNeedingReply: number;
}

export interface ReviewFilters {
  provider?: string;
  rating?: number;
  needsReply?: boolean;
  accountId?: string;
  page?: number;
}

export const reviewsApi = {
  list(filters: ReviewFilters) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => v !== undefined && v !== '' && v !== false && params.set(k, String(v)));
    return apiClient.get<{ reviews: Review[]; accounts: ReviewAccount[]; pagination: { page: number; limit: number; total: number } }>(
      `/api/v1/reviews${params.toString() ? `?${params}` : ''}`
    );
  },
  summary: (days = 90) => apiClient.get<ReviewSummary>(`/api/v1/reviews/summary?days=${days}`),
  sync: () => apiClient.post<{ accounts: number; created: number; failed: number }>('/api/v1/reviews/sync', {}),
  reply: (id: string, text: string) => apiClient.post<Review>(`/api/v1/reviews/${id}/reply`, { text }),
  sources: () => apiClient.get<{ sources: ReviewSource[]; available: { trustpilot: boolean; yelp: boolean }; yelpAddon: boolean }>('/api/v1/reviews/sources'),
  connectTrustpilot: (domain: string) => apiClient.post<{ url: string; business: string }>('/api/v1/reviews/sources/trustpilot/connect', { domain }),
  addYelp: (business: string) => apiClient.post<{ id: string; name: string }>('/api/v1/reviews/sources/yelp', { business }),
  removeSource: (id: string) => apiClient.delete(`/api/v1/reviews/sources/${id}`),
  reportPdf: (days = 90) => apiClient.get<Blob>(`/api/v1/reviews/report.pdf?days=${days}`, { responseType: 'blob' }),
  suggestions: (id: string) =>
    apiClient.post<{ suggestions: Array<{ tone: string; text: string }> }>(`/api/v1/reviews/${id}/suggestions`, {}),
};
