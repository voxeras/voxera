import { Alert, NativeEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { desk } from './desk';
import { targetFromData, type PushTarget } from './pushRouting';

/**
 * Firebase Cloud Messaging. Everything here is a no-op until the Firebase config files
 * (GoogleService-Info.plist / google-services.json) are added to the native projects, so the
 * app runs normally without a Firebase project.
 */

type MessagingModule = typeof import('@react-native-firebase/messaging');

function loadMessaging(): { m: MessagingModule; instance: any } | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const app = require('@react-native-firebase/app') as typeof import('@react-native-firebase/app');
    if (!app.getApps().length) return null;
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const m = require('@react-native-firebase/messaging') as MessagingModule;
    return { m, instance: m.getMessaging() };
  } catch {
    return null;
  }
}

export function isPushAvailable(): boolean {
  return loadMessaging() !== null;
}

/** Registered in index.js so Android can wake JS for data messages in the background. */
export function registerBackgroundHandler() {
  const fcm = loadMessaging();
  if (!fcm) return;
  fcm.m.setBackgroundMessageHandler(fcm.instance, async () => undefined);
}

async function sendToken(token: string) {
  if (!token) return;
  await desk.post('/api/v1/notifications/devices', { token, platform: Platform.OS });
}

/**
 * Asks for notification permission (called once the user has signed in) and registers this
 * device's FCM token with the API. Returns a cleanup for the token-refresh listener.
 */
export async function registerForPush(): Promise<() => void> {
  const fcm = loadMessaging();
  if (!fcm) {
    // Development builds without Firebase still ask on iOS, so notification taps and the
    // Approve / Reject buttons can be tested with `xcrun simctl push` (no token to register).
    const local = NativeModules.VoxeraPushActions as { requestLocalPermission?: () => Promise<boolean> } | undefined;
    if (__DEV__ && Platform.OS === 'ios' && local?.requestLocalPermission) await local.requestLocalPermission();
    return () => undefined;
  }
  const { m, instance } = fcm;
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
    const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (granted !== PermissionsAndroid.RESULTS.GRANTED) return () => undefined;
  } else {
    const status = await m.requestPermission(instance);
    if (status !== m.AuthorizationStatus.AUTHORIZED && status !== m.AuthorizationStatus.PROVISIONAL) {
      return () => undefined;
    }
  }
  await sendToken(await m.getToken(instance));
  return m.onTokenRefresh(instance, (token) => {
    sendToken(token).catch(() => undefined);
  });
}

/** Stops pushes to this device after sign-out (the API drops the old token on its next send). */
export async function unregisterPush() {
  const fcm = loadMessaging();
  if (!fcm) return;
  await fcm.m.deleteToken(fcm.instance).catch(() => undefined);
}

interface NativeAction {
  action?: string;
  data?: Record<string, string>;
}

/**
 * Listens for notification taps, Approve / Reject button taps (iOS native module; Android
 * uses voxera:// links handled with Linking) and foreground messages.
 */
export function attachPushHandlers(onTarget: (target: PushTarget) => void): () => void {
  const cleanups: Array<() => void> = [];

  const actions = NativeModules.VoxeraPushActions as { takePendingAction?: () => Promise<NativeAction | null> } | undefined;
  if (Platform.OS === 'ios' && actions?.takePendingAction) {
    const drain = () =>
      actions.takePendingAction!()
        .then((pending) => {
          const target = pending ? targetFromData(pending.data, pending.action) : null;
          if (target) onTarget(target);
        })
        .catch(() => undefined);
    const emitter = new NativeEventEmitter(NativeModules.VoxeraPushActions);
    const sub = emitter.addListener('VoxeraPushAction', drain);
    cleanups.push(() => sub.remove());
    drain();
  }

  const fcm = loadMessaging();
  if (fcm) {
    const { m, instance } = fcm;
    m.getInitialNotification(instance)
      .then((message) => {
        const target = message ? targetFromData(message.data) : null;
        if (target) onTarget(target);
      })
      .catch(() => undefined);
    cleanups.push(
      m.onNotificationOpenedApp(instance, (message) => {
        const target = targetFromData(message.data);
        if (target) onTarget(target);
      })
    );
    cleanups.push(
      m.onMessage(instance, (message) => {
        const title = message.notification?.title || String(message.data?.title || 'Voxera');
        const body = message.notification?.body || String(message.data?.body || '');
        const target = targetFromData(message.data);
        Alert.alert(title, body, target ? [{ text: 'Later', style: 'cancel' }, { text: 'Open', onPress: () => onTarget(target) }] : undefined);
      })
    );
  }

  return () => cleanups.forEach((cleanup) => cleanup());
}

/** Approve or reject from a notification button, in the workspace the notification came from. */
export async function decideFromNotification(target: PushTarget) {
  if (!target.id || !target.action) return;
  const headers: Record<string, string> = {};
  if (target.organizationId) headers['X-Organization-Id'] = target.organizationId;
  if (target.workspaceId) headers['X-Workspace-Id'] = target.workspaceId;
  await desk.postWith(`/api/v1/approvals/requests/${target.id}/action`, { action: target.action }, headers);
}
