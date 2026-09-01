# Voxera — Architecture Overview

**Product**: Voxera — Next-Generation Social Media Management SaaS  
**Current Phase**: Phase 1 — Foundation  

## System Architecture

Voxera follows a **modular monolith** architecture with clearly defined service boundaries.

### Key Architectural Decisions

| # | Decision | Choice |
|---|---|---|
| ADR-001 | Architecture style | Modular monolith |
| ADR-002 | Primary database | MongoDB with Mongoose |
| ADR-003 | Multi-tenancy | Shared collections with explicit tenant scoping |
| ADR-004 | Authentication | JWT access + opaque refresh, HTTP-only cookies |
| ADR-005 | Authorization | Two-tier RBAC (org roles + workspace roles) |
| ADR-006 | Tenant isolation | Explicit repository parameters (no Mongoose hooks) |
| ADR-007 | Event delivery | Transactional Outbox → BullMQ |
| ADR-008 | Social provider | Interface + capability system + registry |
| ADR-009 | Monorepo | Turborepo + pnpm workspaces |
| ADR-016 | Membership model | org_memberships + workspace_memberships |
| ADR-017 | Publishing model | content_items + publications |
| ADR-018 | Social accounts | provider_accounts + connections (exclusive org ownership) |
| ADR-019 | Worker deployment | Single apps/worker/ with domain processors |
| ADR-020 | Encryption | EncryptionService with EncryptedField + key rotation |
| ADR-021 | Usage counters | Materialized with atomic enforcement + reconciliation |

### Social Account Ownership Rule

A social provider account (identified by `provider` + `providerAccountId`) is owned by
**exactly one organization**. Within that organization, the account may be connected to
**multiple workspaces** via `social_account_connections`.

If another organization attempts to connect the same provider account, the connection
is rejected with a clear error explaining that the account is already owned by another
organization.

### Monorepo Structure

```
voxera/
├── apps/
│   ├── api/          # Express.js API server
│   ├── web/          # Next.js frontend
│   └── worker/       # BullMQ background workers
├── packages/
│   ├── config/       # Shared ESLint, TS, Tailwind configs
│   ├── types/        # Shared TypeScript types
│   ├── constants/    # Shared constants and enums
│   ├── validation/   # Shared Zod schemas
│   ├── utils/        # Shared utilities (encryption, date, etc.)
│   ├── events/       # Event system (outbox, consumers)
│   └── ui/           # Design system components
├── infrastructure/
│   └── docker/       # Docker Compose for local development
└── docs/
    └── architecture/ # Architecture documentation
```

For full architecture details, see the Phase 0 Architecture Document.
