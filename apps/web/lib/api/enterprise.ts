import { apiClient } from './client';
import {
  EnterpriseSsoConfiguration,
  EnterpriseDomain,
  ScimProvisioningToken,
} from '@voxera/types';

export const enterpriseApi = {
  // SSO Configuration
  getSsoConfig: async () => {
    return apiClient.get<EnterpriseSsoConfiguration | null>('/api/v1/enterprise/sso/configuration');
  },

  saveSsoConfig: async (data: Partial<EnterpriseSsoConfiguration> & { saml?: any; oidc?: any }) => {
    return apiClient.post<EnterpriseSsoConfiguration>('/api/v1/enterprise/sso/configurations', data);
  },

  disableSso: async () => {
    return apiClient.delete('/api/v1/enterprise/sso/configuration');
  },

  // Domains
  listDomains: async () => {
    return apiClient.get<EnterpriseDomain[]>('/api/v1/enterprise/sso/domains');
  },

  addDomain: async (domain: string, verificationMethod: 'dns_txt' | 'email' | 'manual' = 'dns_txt') => {
    return apiClient.post<{ domain: EnterpriseDomain; verificationToken: string; dnsRecord: any }>(
      '/api/v1/enterprise/sso/domains',
      { domain, verificationMethod }
    );
  },

  verifyDomain: async (domainId: string) => {
    return apiClient.post<EnterpriseDomain>(`/api/v1/enterprise/sso/domains/${domainId}/verify`);
  },

  deleteDomain: async (domainId: string) => {
    return apiClient.delete(`/api/v1/enterprise/sso/domains/${domainId}`);
  },

  // SCIM Tokens
  listScimTokens: async () => {
    return apiClient.get<ScimProvisioningToken[]>('/api/v1/enterprise/scim/tokens');
  },

  createScimToken: async (name: string, expiresInDays?: number) => {
    return apiClient.post<{
      id: string;
      name: string;
      token: string;
      expiresAt?: string;
      scimBaseUrl: string;
    }>('/api/v1/enterprise/scim/tokens', { name, expiresInDays });
  },

  revokeScimToken: async (tokenId: string) => {
    return apiClient.delete(`/api/v1/enterprise/scim/tokens/${tokenId}`);
  },
};
