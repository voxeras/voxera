import { apiClient } from './client';

export interface Review {
  _id: string;
  socialProviderAccountId: string;
  provider: 'google_business' | 'facebook';
  rating: number | null;
  recommendation: 'positive' | 'negative' | null;
  text: string;
  authorName: string;
  authorAvatarUrl: string | null;
  reviewedAt: string;
  reply: { text: string; at: string; byUserId: string | null; source: 'voxera' | 'platform' } | null;
}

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
  suggestions: (id: string) =>
    apiClient.post<{ suggestions: Array<{ tone: string; text: string }> }>(`/api/v1/reviews/${id}/suggestions`, {}),
};
