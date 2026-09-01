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
