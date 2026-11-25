import { apiClient } from './client';
import type { User, SessionInfo } from '@voxera/types';

export interface LoginResponse {
  user: User;
  accessToken: string;
  refreshToken?: string;
  expiresIn: number;
}

export interface RegisterResponse {
  user: User;
  accessToken: string;
  refreshToken?: string;
  expiresIn: number;
}

export const authApi = {
  async register(data: {
    email: string;
    password?: string;
    firstName: string;
    lastName: string;
    timezone?: string;
  }): Promise<RegisterResponse> {
    return apiClient.post<RegisterResponse>('/api/v1/auth/register', data, { skipAuth: true });
  },

  async login(data: { email: string; password?: string }): Promise<LoginResponse> {
    return apiClient.post<LoginResponse>('/api/v1/auth/login', data, { skipAuth: true });
  },

  async logout(data?: { refreshToken?: string }): Promise<void> {
    return apiClient.post<void>('/api/v1/auth/logout', data);
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    return apiClient.post<{ message: string }>(
      '/api/v1/auth/password/forgot',
      { email },
      { skipAuth: true }
    );
  },

  async resetPassword(token: string, password: string):Promise<{ message: string }> {
    return apiClient.post<{ message: string }>(
      '/api/v1/auth/password/reset',
      { token, password },
      { skipAuth: true }
    );
  },

  async verifyEmail(token: string): Promise<{ message: string }> {
    return apiClient.post<{ message: string }>(
      '/api/v1/auth/email/verify',
      { token },
      { skipAuth: true }
    );
  },

  async resendVerificationEmail(email: string): Promise<{ message: string }> {
    return apiClient.post<{ message: string }>(
      '/api/v1/auth/email/resend-verification',
      { email },
      { skipAuth: true }
    );
  },

  async getSessions(): Promise<SessionInfo[]> {
    return apiClient.get<SessionInfo[]>('/api/v1/auth/sessions');
  },

  async revokeSession(sessionId: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(`/api/v1/auth/sessions/${sessionId}`);
  },

  async revokeAllSessions(): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>('/api/v1/auth/sessions');
  },

  getGoogleAuthUrl(returnUrl?: string): string {
    const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    return `${base}/api/v1/auth/google${returnUrl ? `?returnUrl=${encodeURIComponent(returnUrl)}` : ''}`;
  },

  async updateOnboarding(data: {
    step?: number;
    role?: 'creator' | 'small_business' | 'agency' | 'enterprise' | 'other';
    companySize?: string;
    primaryGoals?: string[];
    intendedChannels?: string[];
    organizationName?: string;
    workspaceName?: string;
    timezone?: string;
    selectedPlan?: 'free' | 'pro' | 'business' | 'enterprise';
    billingInterval?: 'monthly' | 'yearly';
    currency?: string;
    skip?: boolean;
  }): Promise<{ user: User }> {
    return apiClient.patch<{ user: User }>('/api/v1/auth/onboarding', data);
  },

  async completeOnboarding(): Promise<{ user: User }> {
    return apiClient.post<{ user: User }>('/api/v1/auth/onboarding/complete', {});
  },

  async updateChecklist(data: { dismissed?: boolean }): Promise<{ user: User }> {
    return apiClient.patch<{ user: User }>('/api/v1/auth/onboarding/checklist', data);
  },

  async updatePreferences(data: {
    locale?: string;
    theme?: 'light' | 'dark' | 'system';
    density?: 'comfortable' | 'compact';
  }): Promise<{ user: User }> {
    return apiClient.patch<{ user: User }>('/api/v1/auth/me', data);
  },
};
