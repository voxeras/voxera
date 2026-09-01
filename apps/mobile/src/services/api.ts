import { VoxeraClient } from '@voxera/client-sdk';
import { tokenStorage } from './keychain';

export const apiClient = new VoxeraClient({
  baseUrl: 'https://api.voxera.io',
  storage: tokenStorage,
});
