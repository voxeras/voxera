import { apiClient } from './client';

export type Ga4Status =
  | { connected: false }
  | { connected: true; propertyId: string; clientEmail: string; lastCheckedAt: string | null; lastError: string | null };

export interface Ga4TrafficRow {
  source: string;
  medium: string;
  campaign: string;
  sessions: number;
  engagedSessions: number;
  conversions: number;
  revenue: number;
}

export interface Ga4Traffic {
  propertyId: string;
  range: string;
  rows: Ga4TrafficRow[];
  totals: { sessions: number; engagedSessions: number; conversions: number; revenue: number };
}

export const ga4Api = {
  status: () => apiClient.get<Ga4Status>('/api/v1/analytics/ga4'),
  connect: (propertyId: string, serviceAccountJson: string) =>
    apiClient.put<Ga4Status>('/api/v1/analytics/ga4', { propertyId, serviceAccountJson }),
  disconnect: () => apiClient.delete<Ga4Status>('/api/v1/analytics/ga4'),
  traffic: (range: string) => apiClient.get<Ga4Traffic>('/api/v1/analytics/ga4/traffic', { params: { range } }),
};
