'use client';

import * as React from 'react';
import { browserErrorReporter, isOwnError } from '../../lib/observability/error-reporter';

/** Sends uncaught browser errors and unhandled promise rejections to the error tracker. */
export function ErrorReporting() {
  React.useEffect(() => {
    if (!browserErrorReporter.enabled) return;
    const page = () => ({ method: 'GET', url: window.location.pathname });
    const onError = (e: ErrorEvent) => {
      if (!e.error || !isOwnError(e.filename, window.location.origin)) return;
      void browserErrorReporter.capture(e.error, { request: page(), tags: { kind: 'window.onerror' } });
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      if (!(e.reason instanceof Error)) return;
      void browserErrorReporter.capture(e.reason, { request: page(), tags: { kind: 'unhandledrejection' } });
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);
  return null;
}
