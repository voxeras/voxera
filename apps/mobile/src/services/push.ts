import { PermissionsAndroid, Platform } from 'react-native';
import { desk } from './desk';

export async function registerDeviceToken() {
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
    const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (granted !== PermissionsAndroid.RESULTS.GRANTED) return;
  }
  try {
    const messaging = require('@react-native-firebase/messaging').default;
    if (!messaging) return;
    const status = await messaging().requestPermission();
    if (!status) return;
    const token = await messaging().getToken();
    if (!token) return;
    await desk.post('/api/v1/notifications/devices', { token, platform: Platform.OS });
  } catch {
    // FCM client is not in this build; in-app notifications still work.
  }
}
