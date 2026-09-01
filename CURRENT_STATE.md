# Voxera — Current State

**Product**: Voxera (Next-Generation Social Media Management SaaS)  
**Current Phase**: Phase 8 Complete (Production Integrations & External Service Platform)  
**Last Updated**: 2026-08-28  

---

## 1. Executive Summary

### Backend Status (Phases 1 through 8 — Completed, Hardened & Validated)
- **Phase 1**: Monorepo Foundation & Infrastructure (pnpm workspaces, Turborepo, TypeScript, MongoDB, Redis, Docker).
- **Phase 2**: Authentication & Identity (JWT access tokens, HTTP-only refresh tokens, multi-device sessions, password reset, email verification, Google OAuth).
- **Phase 3 & 3.1**: Multi-Tenancy, Organizations, Workspaces & RBAC (Tenant context extraction, organization memberships, workspace memberships, invitation tokens, ownership consistency).
- **Phase 4**: Universal Social Media Integrations (7 providers: Meta/FB/IG, LinkedIn, X, YouTube, TikTok, Pinterest, Threads; PKCE OAuth, AES-256-GCM encrypted credentials, webhooks).
- **Phase 5**: Content Creation & Media Management (Content items, sequential version snapshots, variant validation, pre-signed S3 media uploads, multi-stage approval workflow engine).
- **Phase 6**: Publishing Engine & Multi-Platform Scheduler (Universal 7-provider publishing execution plans, atomic scheduler claiming, content version binding, deterministic idempotency, network uncertainty reconciliation, audit history).
- **Phase 7**: Analytics, Engagement, Unified Inbox & Social Intelligence (Analytics engine, Unified Inbox, Social Listening, Notifications, Global Search, Reports & BI, Automations, AI Engine, Integrations Hub, Developer Platform, Audit Logs, Billing & Quotas).
- **Phase 8**: Production Integrations & External Service Platform:
  - 🤖 **Production AI Provider Platform**: `AiProviderRegistry` with pluggable `OpenAiProvider`, `AnthropicProvider`, `GoogleAiProvider`, and `MockAiProvider`; centralized `AiPricingRegistry` for USD token accounting; atomic quota enforcement and warning events.
  - 💳 **Stripe Billing Integration**: `StripeBillingProvider` with customer creation, hosted Checkout sessions, Customer Portal redirects, subscription lifecycle management, and timing-safe idempotent webhook processing (`POST /api/v1/webhooks/stripe`).
  - 📊 **Live Social Data & Ingestion Architecture**: `SocialSyncCheckpointModel` for incremental cursored syncs, capability checks, and error recovery.
  - 🔔 **Real-Time Notification Infrastructure**: `SseService` with 30s heartbeats and tenant isolation; `RedisPubSubService` for multi-node cluster broadcasting; `useSSENotifications` React hook.
  - 🪝 **Shared Webhook Reliability Layer**: `WebhookDeliveryService` with SSRF protection, HMAC-SHA256 timestamped signatures, exponential backoff, dead-lettering, and sensitive payload redaction.

### Frontend Status (Frontend Phases A through J + Phase 8 Integrations — 100% Validated)
- **Phase A**: Foundation, App Shell, @voxera/ui design system, Auth/Tenant stores, and RBAC guards.
- **Phase B**: Universal Composer, Planner/Calendar, Content Library & Versioning, Media Manager, Approval Center, Social Channels Hub, Publishing Queue & History.
- **Phase C**: Organization Management, Workspace Administration, Team & Member Management, Invitations, Role Permission Matrix, Security & Active Sessions, Preferences.
- **Phases D–J**: Analytics, Unified Inbox, Social Listening, Deep Search, BI Reports, Automations, AI Assistant, Integrations Hub, Developer Settings, Audit Trail, and Billing Management.
- **Phase 8 Frontend Additions**: `useSSENotifications` hook for live badge updates, `useBilling` hook for Stripe Checkout & Customer Portal redirects.

---

## 2. Validation Baseline

| Command | Target | Result | Details |
|---|---|---|---|
| `pnpm install` | Monorepo Root | **PASS** | Dependencies verified and workspace packages linked |
| `pnpm typecheck` | Monorepo Root (Turbo) | **PASS** | **0 TypeScript errors across all 12 packages & apps** |
| `pnpm lint` | Monorepo Root (Turbo) | **PASS** | **0 ESLint errors** (warnings only on pre-existing `any` types in web) |
| `pnpm test` | Monorepo Root (Turbo) | **PASS** | **166 API tests + 19 Worker tests passing, 40 total test suites, 0 failures** |
| `pnpm build` | Monorepo Root (Turbo) | **PASS** | Clean production compilation of `@voxera/web` (62 static/dynamic routes), `@voxera/api`, and `@voxera/worker` |

---

## 3. Monorepo Structure

```
voxera/
├── apps/
│   ├── api/          # Express.js REST API server (Phases 1-8)
│   │   └── src/modules/
│   │       ├── auth/            # Phase 2: Authentication
│   │       ├── organizations/   # Phase 3: Orgs & Invitations
│   │       ├── workspaces/      # Phase 3.1: Workspaces
│   │       ├── social/          # Phase 4 & 8: Social Integrations & Live Sync
│   │       ├── content/         # Phase 5: Content Management
│   │       ├── media/           # Phase 5: Media Assets
│   │       ├── approvals/       # Phase 5: Approval Workflows
│   │       ├── publications/    # Phase 6: Publishing Engine
│   │       ├── analytics/       # Phase 7: Analytics Engine
│   │       ├── inbox/           # Phase 7: Unified Inbox
│   │       ├── listening/       # Phase 7: Social Listening
│   │       ├── notifications/   # Phase 7 & 8: Notifications & SSE Stream
│   │       ├── search/          # Phase 7: Global Search
│   │       ├── reports/         # Phase 7: Reports & BI
│   │       ├── automations/     # Phase 7: Automation Engine
│   │       ├── ai/              # Phase 7 & 8: AI Engine & Provider Registry
│   │       ├── integrations/    # Phase 7: Third-party Integrations
│   │       ├── developer/       # Phase 7 & 8: API Keys & Webhook Reliability
│   │       ├── audit/           # Phase 7: Audit Logs
│   │       └── billing/         # Phase 7 & 8: Billing & Stripe Integration
│   │
│   ├── web/          # Next.js 14 App Router (Phases A-J + Phase 8 hooks)
│   └── worker/       # BullMQ background job processors (Phases 4-8)
│
└── packages/
    ├── ai/           # Phase 7 & 8: Pluggable AI Providers & Pricing Registry
    ├── config/       # ESLint, TypeScript, Tailwind presets
    ├── constants/    # Permissions, event types (Phases 1-8)
    ├── events/       # Event catalog & routing (Phases 1-8)
    ├── social/       # Social provider adapters
    ├── types/        # Domain model types (Phases 1-8)
    ├── ui/           # Voxera design system components
    ├── utils/        # Shared utilities
    └── validation/   # Zod schemas (Phases 1-8)
```

---

## 4. Phase 8 Architecture Summary

### AI Provider Registry (`packages/ai`)
- **`AiProviderRegistry`**: Dynamic provider resolution with fallback hierarchy: explicit provider → default provider (`AI_DEFAULT_PROVIDER`) → `MockAiProvider`.
- **`AiPricingRegistry`**: Centralized USD pricing per 1,000 input/output tokens.
- **Concurrency & Quotas**: Atomic MongoDB `$inc` updates prevent concurrent request quota overruns; failed calls record `status: 'failed'` and do not consume credits.

### Stripe Billing Integration (`apps/api/src/modules/billing`)
- **`StripeBillingProvider`**: Encapsulates Stripe REST API with timing-safe HMAC signature verification.
- **Routes**:
  - `GET /api/v1/billing/plans` — Plan catalog
  - `POST /api/v1/billing/checkout` — Hosted Checkout session creation
  - `POST /api/v1/billing/portal` — Customer self-serve portal
  - `POST /api/v1/billing/cancel` & `/resume` — Subscription lifecycle management
  - `POST /api/v1/webhooks/stripe` — Idempotent webhook processing with `StripeWebhookEventModel`

### Real-Time Notifications (`SSE` + `Redis Pub/Sub`)
- **`SseService`**: Manages user browser streams with 30s heartbeats, connection limits, and organization tenant isolation.
- **`RedisPubSubService`**: Distributes notification events across multi-instance API deployments via `voxera:notifications`.
- **`useSSENotifications` Hook**: Auto-reconnects and invalidates React Query cache on incoming events.

### Social Sync Architecture (`apps/api/src/modules/social`)
- **`SocialSyncCheckpointModel`**: Tracks per-account, per-sync-type cursors for incremental ingestion.
- **Capability Validation**: Validates provider capability before queuing sync jobs.

### Webhook Reliability Layer (`apps/api/src/modules/developer`)
- **SSRF Protection**: Filters RFC1918 private subnets, loopback addresses, and cloud metadata endpoints.
- **Security**: HMAC-SHA256 timestamped signatures (`X-Voxera-Signature`) and payload credential redaction.
