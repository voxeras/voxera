'use client';

import { T } from '@/components/i18n/t';
import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Button } from '@voxera/ui';
import { browserErrorReporter } from '../../lib/observability/error-reporter';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    if (process.env.NODE_ENV === 'development') console.warn('[Observability] Client error captured:', error.message);
    void browserErrorReporter.capture(error, {
      request: typeof window !== 'undefined' ? { method: 'GET', url: window.location.pathname } : undefined,
      tags: { kind: 'react-error-boundary' },
      extra: { componentStack: errorInfo.componentStack?.slice(0, 4000) },
    });
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex min-h-[400px] flex-col items-center justify-center p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
            <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white"><T k="ui.commonErrorBoundary.somethingWentWrong" /></h2>
          <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.commonErrorBoundary.anUnexpectedErrorOccurredIn" />
          </p>
          <div className="mt-6 flex gap-3">
            <Button variant="outline" onClick={() => this.setState({ hasError: false })}>
              <T k="feedback.tryAgain" />
            </Button>
            <Button onClick={() => window.location.reload()}>
              <T k="ui.commonErrorBoundary.reloadPage" />
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
