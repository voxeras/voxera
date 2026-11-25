import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { VoxeraClient } from '@voxera/client-sdk';
import { tokenStorage } from './keychain';

const API_BASE_KEY = 'voxera.apiBase';
const DEBUG_DEFAULT = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

let unauthorizedHandler: (() => void) | null = null;
let currentBase = DEBUG_DEFAULT;
let client = createClient(currentBase);

function createClient(baseUrl: string): VoxeraClient {
  return new VoxeraClient({
    baseUrl,
    storage: tokenStorage,
    onUnauthorized: () => unauthorizedHandler?.(),
  });
}

export function defaultApiBase(): string {
  return typeof __DEV__ !== 'undefined' && __DEV__ ? DEBUG_DEFAULT : '';
}

export function getApiBase(): string {
  return currentBase;
}

export function getApiClient(): VoxeraClient {
  return client;
}

export function setUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

export async function loadApiBase(): Promise<string> {
  const stored = await AsyncStorage.getItem(API_BASE_KEY);
  const next = (stored || defaultApiBase()).replace(/\/+$/, '');
  currentBase = next;
  client = createClient(next || DEBUG_DEFAULT);
  return currentBase;
}

export async function setApiBase(url: string): Promise<void> {
  const next = url.trim().replace(/\/+$/, '');
  currentBase = next;
  await AsyncStorage.setItem(API_BASE_KEY, next);
  client = createClient(next);
}

/** @deprecated use getApiBase() — kept so existing imports compile until screens switch. */
export const API_BASE = DEBUG_DEFAULT;

export const apiClient = new Proxy({} as VoxeraClient, {
  get(_target, prop) {
    const live = getApiClient() as unknown as Record<string | symbol, unknown>;
    return live[prop];
  },
});
