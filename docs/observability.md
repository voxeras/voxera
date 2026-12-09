# Observability Architecture Guide

## Log Structure & Formatting
All platform services emit JSON logs formatted according to the Voxera Observability standard.

### Standard Log Schema
```json
{
  "level": "info",
  "time": "2026-08-28T22:30:00.000Z",
  "service": "voxera-api",
  "environment": "production",
  "requestId": "req-98765-abcd",
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
  "spanId": "00f067aa0ba902b7",
  "userId": "usr-12345",
  "organizationId": "org-67890",
  "msg": "Publication dispatched to Meta API"
}
```

## Metrics Registry & Prometheus Exporter
Standard metrics available at `GET /metrics`:

| Metric Name | Type | Description | Labels |
|---|---|---|---|
| `voxera_http_requests_total` | Counter | Total HTTP requests | `method`, `route`, `status` |
| `voxera_http_request_duration_seconds` | Histogram | Request latency distribution | `method`, `route`, `status` |
| `voxera_bullmq_jobs_total` | Counter | Processed background jobs | `queue`, `status` |
| `voxera_circuit_breaker_trips_total` | Counter | Number of circuit breaker trips | `service` |
| `voxera_sse_active_connections` | Gauge | Active SSE notification streams | `service` |

## Distributed Tracing & W3C Headers
Services extract and inject standard W3C `traceparent` headers:
```
traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
```
Spans are automatically recorded across HTTP request handling, MongoDB queries, Redis operations, and BullMQ worker job executions.

## Error tracking

Unexpected errors go to an error tracker that accepts Sentry's event format (Sentry, GlitchTip and others), through a small built-in reporter (`packages/utils/src/error-reporter.ts`), not the Sentry SDK. It's **off until a DSN is set**.

| Where | What is reported | Setting |
|---|---|---|
| API, admin API, ops API | Every 5xx response (method, path, user id; never the body), and crashes | `SENTRY_DSN` |
| Worker | Jobs that fail with no retries left (queue, processor, job name), and crashes | `SENTRY_DSN` |
| Web (server) | Render, route handler and server action errors (Next.js `onRequestError` in `instrumentation.ts`) | `SENTRY_DSN` |
| Web (browser) | Uncaught errors and promise rejections from our own scripts, React error boundaries, and the global error page | `NEXT_PUBLIC_SENTRY_DSN` |

- `SENTRY_ENVIRONMENT` (production, staging) and the release (Render or Vercel commit) are attached to each event.
- The same error is sent at most once a minute; each process sends at most 30 events a minute (10 per browser tab), so an outage can't burn the quota.
- Extra data passes through `redactSensitiveData` before it's sent.
- Crash handling keeps Node's behavior: the process logs the error, tries to send it for up to 2 seconds, then exits with code 1.
- Not included: performance tracing, breadcrumbs and source maps. Switch to the official SDK if those are needed; call sites use `capture()` and stay the same.

On Render the setting is in the `voxera-error-tracking` env group; on Vercel set `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` in the project settings.
