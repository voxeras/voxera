'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { Button } from '@voxera/ui';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught an unhandled error:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex min-h-[300px] w-full flex-col items-center justify-center rounded-xl border border-error-200 bg-error-50/50 p-6 text-center dark:border-error-900/40 dark:bg-error-950/20">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-error-100 text-error-600 dark:bg-error-900/50 dark:text-error-400">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h3 className="text-base font-semibold text-error-900 dark:text-error-200">
            <T k="ui.commonErrorBoundary.somethingWentWrong" />
          </h3>
          <p className="mt-1 max-w-md text-xs text-error-700 dark:text-error-400">
            {this.state.error?.message || 'An unexpected rendering error occurred.'}
          </p>
          <div className="mt-5 flex gap-3">
            <Button variant="outline" size="sm" onClick={this.handleReset}>
              <T k="feedback.tryAgain" />
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={() => {
                window.location.reload();
              }}
            >
              <T k="ui.commonErrorBoundary.reloadPage" />
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
