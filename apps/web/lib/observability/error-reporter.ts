// Imported by file (not the package index) so the browser bundle doesn't pull in Node-only helpers.
import { ErrorReporter } from '@voxera/utils/src/error-reporter';

/**
 * Browser-side reporter. On when NEXT_PUBLIC_SENTRY_DSN is set at build time.
 * Only errors from our own scripts are sent (browser extensions and third-party
 * scripts are ignored), at most 10 a minute per tab.
 */
export const browserErrorReporter = new ErrorReporter({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  service: 'web-browser',
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || process.env.NODE_ENV,
  release: process.env.NEXT_PUBLIC_SENTRY_RELEASE || process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
  maxPerMinute: 10,
});

/** True for errors thrown by our own code, served from this site. */
export function isOwnError(filename: string | undefined, origin: string): boolean {
  if (!filename) return false;
  return filename.startsWith(origin) || filename.startsWith('/');
}
