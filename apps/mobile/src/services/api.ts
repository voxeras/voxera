import AsyncStorage from '@react-native-async-storage/async-storage';
import { VoxeraClient } from '@voxera/client-sdk';
import { tokenStorage } from './keychain';
import { ALLOW_API_OVERRIDE, DEBUG_API_URL, IS_DEV_BUILD, PRODUCTION_API_URL } from '../config';

const API_BASE_KEY = 'voxera.apiBase';
const DEBUG_DEFAULT = DEBUG_API_URL;

let unauthorizedHandler: (() => void) | null = null;
let currentBase = IS_DEV_BUILD ? DEBUG_DEFAULT : PRODUCTION_API_URL;
let client = createClient(currentBase);

function createClient(baseUrl: string): VoxeraClient {
  return new VoxeraClient({
    baseUrl,
    storage: tokenStorage,
    onUnauthorized: () => unauthorizedHandler?.(),
  });
}

export function defaultApiBase(): string {
  return IS_DEV_BUILD ? DEBUG_DEFAULT : PRODUCTION_API_URL;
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
  // Release builds ignore any saved override so store users can never be pointed elsewhere.
  const stored = ALLOW_API_OVERRIDE ? await AsyncStorage.getItem(API_BASE_KEY) : null;
  const next = (stored || defaultApiBase()).replace(/\/+$/, '');
  currentBase = next;
  client = createClient(next);
  return currentBase;
}

export async function setApiBase(url: string): Promise<void> {
  if (!ALLOW_API_OVERRIDE) return;
  const next = url.trim().replace(/\/+$/, '');
  currentBase = next;
  await AsyncStorage.setItem(API_BASE_KEY, next);
  client = createClient(next);
}

/** @deprecated use getApiBase(). */
export const API_BASE = defaultApiBase();

export const apiClient = new Proxy({} as VoxeraClient, {
  get(_target, prop) {
    const live = getApiClient() as unknown as Record<string | symbol, unknown>;
    return live[prop];
  },
});
