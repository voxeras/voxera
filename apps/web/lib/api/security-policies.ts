import { apiClient } from './client';
import { OrganizationSecurityPolicy, DataResidencyPolicy } from '@voxera/types';

export const securityPolicyApi = {
  getPolicy: async () => {
    return apiClient.get<OrganizationSecurityPolicy>('/api/v1/security-policies');
  },

  updatePolicy: async (data: Partial<OrganizationSecurityPolicy>) => {
    return apiClient.patch<OrganizationSecurityPolicy>('/api/v1/security-policies', data);
  },

  getDataResidency: async () => {
    return apiClient.get<DataResidencyPolicy>('/api/v1/security-policies/data-residency');
  },

  updateDataResidency: async (data: Partial<DataResidencyPolicy>) => {
    return apiClient.put<DataResidencyPolicy>('/api/v1/security-policies/data-residency', data);
  },
};
