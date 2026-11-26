import { Platform } from 'react-native';

/**
 * Build-time app configuration. Release builds always talk to production; only debug
 * builds may point somewhere else (simulator localhost, or an origin typed in Settings).
 */

/** Production API. Change here if the API moves (e.g. to a custom domain). */
export const PRODUCTION_API_URL = 'https://voxera-api-wuvl.onrender.com';

/** Simulator/emulator default for debug builds (Android emulator reaches the host at 10.0.2.2). */
export const DEBUG_API_URL = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

export const IS_DEV_BUILD = typeof __DEV__ !== 'undefined' && __DEV__;

/** Developer-only switches (API origin override). Never shown to store users. */
export const ALLOW_API_OVERRIDE = IS_DEV_BUILD;

/**
 * App Store 3.1.1 / Play billing policy: the app must not link out to purchase or manage
 * paid plans. Plans are managed on the web; the app only says so in plain text.
 */
export const SHOW_BILLING_LINKS = false;
