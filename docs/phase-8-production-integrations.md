# Voxera — Phase 8: Production Integrations & External Service Platform

## 1. Overview & Architecture

Phase 8 elevates Voxera's foundational and mock external services into a **production-capable integration layer**. All components strictly observe the existing multi-tenant, RBAC-guarded, and encrypted architectural patterns established in Phases 1–7.

```
                                    ┌────────────────────────┐
                                    │    Voxera Web Client   │
                                    │ (Next.js App / Zustand)│
                                    └───────────┬────────────┘
                                                │
                          ┌─────────────────────┴─────────────────────┐
                          │                                           │ (SSE Stream)
                          ▼                                           ▼
               ┌─────────────────────┐                     ┌─────────────────────┐
               │   API Gateway /     │                     │     SseService      │
               │   Express Server    │                     │   (30s Heartbeat)   │
               └──────────┬──────────┘                     └──────────▲──────────┘
                          │                                           │
         ┌────────────────┼────────────────┐                          │ (Pub/Sub)
         ▼                ▼                ▼                          │
┌────────────────┐┌────────────────┐┌────────────────┐     ┌─────────────────────┐
│  AI Provider   ││ Stripe Billing ││ Social Sync &  │     │   Redis Pub/Sub     │
│    Registry    ││    Provider    ││   Checkpoints  │     │   (voxera:notifs)   │
└────────┬───────┘└────────┬───────┘└────────┬───────┘     └──────────▲──────────┘
         │                 │                 │                        │
         ▼                 ▼                 ▼                        │
┌────────────────┐┌────────────────┐┌────────────────┐                │
│ OpenAI / Claude││ Stripe Checkout││ Checkpoints &  │                │
│ Gemini / Mock  ││ Portal / Hooks ││ Provider Caps  │                │
└────────────────┘└────────────────┘└────────────────┘                │
                                                                      │
                                                ┌─────────────────────┴───────┐
                                                │    BullMQ Background Worker │
                                                │  (Idempotent Processors)    │
                                                └─────────────────────────────┘
```

---

## 2. Production AI Provider Platform (`packages/ai`)

### Provider Abstraction & Registry
- **`AiProvider` Interface**: exposes `capabilities(): AiCapabilities`, `generateText`, `rewrite`, `summarize`, `classifySentiment`, `generateHashtags`.
- **`AiProviderRegistry`**: resolution hierarchy:
  1. Explicit requested provider (if registered)
  2. Configured default provider (`AI_DEFAULT_PROVIDER` env)
  3. `MockAiProvider` (always available in dev/test)
- **Concrete Providers**:
  - `OpenAiProvider`: connects to `https://api.openai.com/v1/chat/completions` (GPT-4o, GPT-4o-mini).
  - `AnthropicProvider`: connects to `https://api.anthropic.com/v1/messages` (Claude 3.5 Sonnet, Claude 3 Haiku).
  - `GoogleAiProvider`: connects to Gemini REST API (`gemini-1.5-pro`, `gemini-1.5-flash`).
  - `MockAiProvider`: zero-latency deterministic mock for test suites and offline local development.

### Token Accounting & Cost Tracking
- **`AiPricingRegistry`**: centralized per-model USD cost rates per 1,000 tokens for input and output.
- **`ai_usage` Model**: records every request idempotently using a UUID `requestId`, tracking `promptTokens`, `completionTokens`, `totalTokens`, and `estimatedCostUsd`. Failed provider calls record `status: 'failed'` with 0 tokens and do not deduct from the customer's monthly allowance.
- **Quota Protection**: atomic MongoDB `$inc` updates prevent race conditions when multiple users within an organization generate AI content concurrently.

---

## 3. Stripe Billing Integration (`apps/api/src/modules/billing`)

### Capabilities
- **Customer Lifecycle**: organizations are mapped 1-to-1 to Stripe Customer IDs in `billing_customers`.
- **Checkout Sessions**: `POST /api/v1/billing/checkout` generates hosted Stripe Checkout sessions with `allow_promotion_codes: true`.
- **Customer Portal**: `POST /api/v1/billing/portal` opens the self-serve subscription management portal.
- **Subscription Lifecycle**: supports `active`, `trialing`, `past_due`, and `canceled` states, with cancel-at-period-end and immediate resumption.

### Webhook Reliability & Idempotency
- **Endpoint**: `POST /api/v1/webhooks/stripe`
- **HMAC Signature Verification**: timing-safe comparison with a 5-minute replay-attack tolerance window using `rawBody`.
- **Idempotency Guard**: records every event in `stripe_webhook_events`. Duplicates are acknowledged (`200 OK`) and ignored.

---

## 4. Live Social Data & Ingestion Architecture (`apps/api/src/modules/social`)

### Checkpoints & Capabilities
- **`SocialSyncCheckpointModel`**: maintains per-account, per-syncType cursors (`metrics`, `audience`, `content_performance`, `mentions`, `comments`).
- **Capability Check**: prevents attempting synchronization for providers whose APIs do not support specific data feeds.
- **Concurrency & Failure Recovery**: tracks `consecutiveFailures` and auto-resets on successful ingestion.

---

## 5. Real-Time Notifications (`SSE` + `Redis Pub/Sub`)

### Architecture
1. **Persistence First**: every notification is written to MongoDB before any real-time transmission is attempted.
2. **Local Delivery**: `SseService` writes directly to active browser streams connected to the local API replica.
3. **Cluster Broadcast**: `RedisPubSubService` publishes to `voxera:notifications` channel to reach SSE clients connected to other API replicas.
4. **Resilience**: if Redis or SSE fails, the notification is already safely saved in MongoDB and visible upon normal page load or polling.

### SSE Stream Endpoint
- `GET /api/v1/notifications/stream`
- Authenticated via JWT cookie / header with tenant context verification.
- Emits `: heartbeat\n\n` comments every 30 seconds to prevent reverse proxy timeouts.
- Automatically isolates deliveries by `organizationId`.

---

## 6. Shared Webhook Reliability Layer

- **SSRF Protection**: `WebhookDeliveryService.isSafeUrl()` blocks loopback (`127.0.0.1`, `localhost`), RFC1918 private subnets (`10.0.0.0/8`, `192.168.0.0/16`, `172.16.0.0/12`), AWS metadata (`169.254.169.254`), and non-HTTP protocols.
- **HMAC Signatures**: outbound webhooks include timestamped signatures (`X-Voxera-Signature: t=...,v1=...`).
- **Data Redaction**: passwords, keys, tokens, and secrets are replaced with `[REDACTED]` prior to dispatch.
- **Dead-Letter Handling**: failed deliveries transition to `dead_letter` status after 5 attempts.

---

## 7. Environment Variables

| Variable | Type | Default | Description |
|---|---|---|---|
| `OPENAI_API_KEY` | string | `optional` | OpenAI API key |
| `ANTHROPIC_API_KEY` | string | `optional` | Anthropic Claude API key |
| `GOOGLE_AI_API_KEY` | string | `optional` | Google Gemini API key |
| `AI_DEFAULT_PROVIDER` | string | `'mock'` | Default provider (`openai`, `anthropic`, `google`, `mock`) |
| `STRIPE_SECRET_KEY` | string | `optional` | Stripe secret API key (`sk_live_...` or `sk_test_...`) |
| `STRIPE_WEBHOOK_SECRET` | string | `optional` | Stripe webhook signing secret (`whsec_...`) |
| `STRIPE_PUBLISHABLE_KEY` | string | `optional` | Stripe publishable key (`pk_...`) |
| `REDIS_URL` | string | `redis://localhost:6379` | Redis connection string for BullMQ & Pub/Sub |
