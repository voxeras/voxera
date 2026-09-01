'use client';

export function trackRouteTransition(pathname: string, durationMs: number): void {
  if (process.env.NODE_ENV === 'development') {
    // Log route performance in development
    console.debug(`[Performance] Route transition to ${pathname} took ${durationMs.toFixed(1)}ms`);
  }
}

export function reportWebVitals(metric: any): void {
  if (process.env.NODE_ENV === 'development') {
    console.debug(`[Web-Vitals] ${metric.name}: ${metric.value.toFixed(2)} (${metric.rating})`);
  }
}
