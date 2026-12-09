import { ErrorReporter } from '@voxera/utils/src/error-reporter';

/** Next.js calls this once per server start. Nothing to set up; the reporter is created lazily. */
export function register() {}

let reporter: ErrorReporter | null = null;

/**
 * Server-side render, route handler and server action errors, sent to the error tracker
 * when SENTRY_DSN is set (Next.js 15 `onRequestError` hook).
 */
export async function onRequestError(
  error: unknown,
  request: { path: string; method: string },
  context: { routerKind: string; routePath: string; routeType: string }
) {
  reporter ??= new ErrorReporter({
    dsn: process.env.SENTRY_DSN,
    service: 'web',
    environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV,
    release: process.env.SENTRY_RELEASE || process.env.VERCEL_GIT_COMMIT_SHA,
  });
  await reporter.capture(error, {
    request: { method: request.method, url: request.path.split('?')[0] },
    tags: { routePath: context.routePath, routeType: context.routeType, routerKind: context.routerKind },
  });
}
