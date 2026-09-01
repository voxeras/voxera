# Voxera

**Next-Generation Social Media Management SaaS Platform**

Voxera is a production-grade, enterprise-ready social media management platform that allows individuals, businesses, agencies, and enterprise organizations to manage multiple social media accounts from a single workspace.

## Architecture

- **Modular monolith** with clean architecture per module
- **MongoDB** with explicit multi-tenant isolation
- **Redis** for caching, sessions, rate limiting, and job queues
- **BullMQ** for background job processing
- **Transactional Outbox** for reliable event delivery
- **Next.js** frontend with Tailwind CSS design system

See [Architecture Overview](docs/architecture/overview.md) for details.

## Prerequisites

- **Node.js** >= 20.0.0
- **pnpm** >= 9.0.0
- **Docker** and **Docker Compose**

## Quick Start

### 1. Clone and Install

```bash
git clone <repo-url> voxera
cd voxera
pnpm install
```

### 2. Environment Configuration

```bash
cp .env.example .env
# Edit .env with your local configuration
# Generate encryption key:
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Start Infrastructure

```bash
pnpm docker:up
```

This starts:
- MongoDB replica set (ports 27017, 27018, 27019)
- Redis (port 6379)
- MinIO — S3-compatible storage (port 9000, console 9001)
- MailHog — email testing (SMTP 1025, web UI 8025)

### 4. Start Development Servers

```bash
# Start everything
pnpm dev

# Or start individually
pnpm dev:api     # API server on http://localhost:4000
pnpm dev:web     # Web app on http://localhost:3000
pnpm dev:worker  # Background worker
```

### 5. Verify

```bash
# Health check
curl http://localhost:4000/health

# Readiness check (MongoDB + Redis)
curl http://localhost:4000/health/ready
```

## Project Structure

```
voxera/
├── apps/
│   ├── api/          # Express.js API server
│   ├── web/          # Next.js frontend
│   └── worker/       # BullMQ background workers
├── packages/
│   ├── config/       # Shared ESLint, TypeScript, Tailwind configs
│   ├── types/        # Shared TypeScript type definitions
│   ├── constants/    # Shared constants and enums
│   ├── validation/   # Shared Zod validation schemas
│   ├── utils/        # Shared utilities (encryption, date, etc.)
│   ├── events/       # Event system (outbox writer, consumers)
│   └── ui/           # Design system components
├── infrastructure/
│   └── docker/       # Docker Compose for local development
└── docs/
    └── architecture/ # Architecture documentation
```

## Available Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start all apps in development mode |
| `pnpm build` | Build all packages and apps |
| `pnpm lint` | Run ESLint across the monorepo |
| `pnpm typecheck` | Run TypeScript type checking |
| `pnpm test` | Run test suites |
| `pnpm format` | Format code with Prettier |
| `pnpm docker:up` | Start Docker infrastructure |
| `pnpm docker:down` | Stop Docker infrastructure |
| `pnpm clean` | Remove all build artifacts |

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14, React 18, Tailwind CSS, Zustand, React Query |
| API | Express.js, TypeScript, Zod validation |
| Database | MongoDB 7.0 (Mongoose ODM) |
| Cache/Queue | Redis 7, BullMQ |
| Object Storage | S3-compatible (MinIO for dev) |
| Email | SendGrid |
| AI | Multi-provider (OpenAI, Anthropic, Google) |
| Monorepo | Turborepo, pnpm workspaces |

## Current Phase

**Phase 1 — Foundation** ✅

## License

UNLICENSED — Proprietary
