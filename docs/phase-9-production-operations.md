# Phase 9: Production Readiness, Reliability, Observability & Platform Operations

## Architecture Overview

Phase 9 establishes the production operations, reliability, observability, and compliance foundation for the Voxera multi-tenant SaaS platform.

```mermaid
graph TD
    Client[Next.js Client / Mobile] -->|W3C Traceparent| Gateway[Express.js API Layer]
    Gateway -->|Distributed Rate Limiter| RateLimit[Redis Sliding Window]
    Gateway -->|Tenant Context & Admin Guard| Auth[RBAC & Platform Admin]
    Gateway -->|Prometheus Exporter| Metrics[GET /metrics]
    Gateway -->|Deep Readiness Probe| Health[GET /health/ready]
    Gateway -->|Circuit Breaker & Retry| ExtApi[Social / AI / Stripe APIs]
    Gateway -->|Transactional Outbox| Outbox[MongoDB Outbox]
    Outbox -->|Async Dispatch| BullMQ[BullMQ Queues]
    BullMQ --> Worker[Worker Processors]
    BullMQ -->|Failures| DLQ[Dead-Letter Queue API]
    DLQ --> AdminUI[Operations Dashboard /app/admin]
```

---

## 1. Observability Package (`@voxera/observability`)
- **Structured JSON Logging**: Powered by Pino with zero-overhead mixins for `requestId`, `traceId`, `spanId`, `userId`, `organizationId`, and `workspaceId`.
- **Recursive Sensitive Redaction**: Automatically scrubs passwords, authorization headers, API keys, tokens, and encryption secrets before serialization.
- **Prometheus Metrics Engine**: Exposes standard Prometheus text metrics at `GET /metrics` for HTTP latency histograms, database query durations, queue depths, active SSE connections, and circuit breaker trip counters.
- **OpenTelemetry-Compatible Tracing**: Supports W3C `traceparent` context propagation across HTTP headers, background jobs, and worker processors.
- **Deep Health Probes**:
  - `GET /health/live`: Simple liveness probe for orchestrators (Kubernetes / ECS).
  - `GET /health/ready`: Deep readiness probe verifying active database readiness, Redis responsiveness, BullMQ, and encryption key configurations with latency benchmarks.

---

## 2. Resilience & Circuit Breakers (`@voxera/utils`)
- **Per-Provider Circuit Breakers**:
  - `CLOSED`: Normal operation; errors recorded in a 60s rolling window.
  - `OPEN`: Tripped upon reaching failure threshold (default: 5); fails fast with remaining cooldown duration.
  - `HALF_OPEN`: Allows controlled probe requests after cooldown to verify upstream recovery before returning to `CLOSED`.
- **Retry Policy with Full Jitter**:
  - Exponential backoff: \( \text{delay} = \min(\text{maxDelay}, \text{baseDelay} \cdot 2^{\text{attempt}-1}) \times \text{random}() \).
  - Handles `Retry-After` HTTP headers from rate-limited social networks.
  - Strict error classification (never retries 4xx client errors).

---

## 3. Distributed Rate Limiting & Social Provider Limits
- **Redis Sliding Window Limiter**:
  - Scopes: `IP`, `USER`, `ORGANIZATION`, `WORKSPACE`, `API_KEY`.
  - Standard headers: `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`, `Retry-After`.
- **Provider Rate Limit Tracker**:
  - Monitors provider remaining allowances and reset timestamps per social account.
  - Throttles downstream scheduling proactively when quotas are exhausted.

---

## 4. BullMQ Background Job Observability & DLQ Manager
- **Queue Monitor Service**: Real-time stats on waiting, active, completed, failed, and delayed jobs.
- **Stuck Job Detection**: Flags workers running beyond timeout thresholds.
- **DLQ Management Platform**:
  - `GET /api/v1/admin/dlq`: List dead-letter jobs with sanitized stack traces and redacted data.
  - `POST /api/v1/admin/dlq/:queueName/:jobId/retry`: Idempotent manual job retry.
  - `DELETE /api/v1/admin/dlq/:queueName/:jobId`: Discard dead-letter job.
  - `POST /api/v1/admin/dlq/bulk-retry`: Bulk recovery.

---

## 5. Feature Flag Platform
- **Scope Hierarchy**: Evaluated in order: `USER` $\rightarrow$ `WORKSPACE` $\rightarrow$ `ORGANIZATION` $\rightarrow$ `GLOBAL`.
- **Deterministic Percentage Rollouts**: Consistent bucket assignment via MD5 hash modulus 100 on `(flagKey + ':' + entityId)`.
- **Frontend Integration**: `<FeatureFlag flag="...">` component and `useFeatureFlag` hook.

---

## 6. Privacy & Data Retention (GDPR/CCPA)
- **Asynchronous Data Export**: `POST /api/v1/privacy/export` compiles and signs encrypted user archives expiring in 7 days.
- **Account Deletion with Grace Period**: `POST /api/v1/privacy/delete-request` initiates a 30-day reversible grace period before automated purging.
- **Automated Lifecycle Purging**: `DataRetentionCleanupProcessor` enforces retention policies with legal hold protections.

---

## 7. Platform Operations Dashboard (`/app/admin`)
- Strictly protected by `User.platformRole === 'platform_admin'`.
- Dedicated operational interfaces for System Health, Queues, DLQ Inspection, Feature Flag toggling, and Runtime process telemetry.
