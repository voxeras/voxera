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
