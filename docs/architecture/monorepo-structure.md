# Monorepo Structure: Customer, Admin and Ops

**Date:** 2026-11-26 · **Status:** steps 1–5 done; deployment config pending

## Decisions
| Question | Decision |
|---|---|
| Panel split | **Admin** is the engineering console: health, queues, failed jobs (DLQ), regions, data platform, system. **Ops** is the business console: config (plans, pricing, feature flags, global settings) and CRM (customers, subscriptions, notes, support, leads). |
| Admin/ops frontend | React + Vite single-page apps, Tailwind, sharing `packages/console-ui` (API client, staff sign-in, layout, UI parts). The customer web app stays on Next.js. |
| Staff login | Separate staff accounts with roles, their own token secret, and required 2FA. Customer tokens can never open internal tools. |
| Shared data | Mongoose models and the DB connection move into `@voxera/db`, imported by api, admin-api and ops-api. |

## Target layout
```
apps/
  web/          Next.js        customer web app            :3000
  mobile/       React Native   customer iOS and Android app
  extension/    React          browser extension
  api/          Express        customer API                :4000
  worker/       BullMQ         background jobs
  admin-web/    React + Vite   engineering console         :3100
  admin-api/    Express        engineering console backend :4100
  ops-web/      React + Vite   config and CRM console      :3200
  ops-api/      Express        config and CRM backend      :4200
packages/
  db/           Mongoose models and connection (shared by all backends)
  staff-auth/   staff roles, token issue and verify, password and TOTP helpers
  console-ui/   shared React kit for admin-web and ops-web
  ui, types, constants, validation, ...   (unchanged)
```

## Why this spreads the load
- Each backend is its own process and deployment, scaled on its own. Heavy internal queries (CRM search, reports, queue scans) never compete with customer requests.
- Admin and ops can read from a Mongo secondary (`readPreference=secondaryPreferred`) for list and report screens, and write to the primary.
- Each backend has its own rate limits, CORS origin and secrets. Admin and ops can sit behind a VPN or IP allowlist without touching the customer surface.

## Staff identity
- `StaffUser`: email, password hash, roles, TOTP secret (encrypted), status, last login. `StaffSession`: refresh token hash, IP, user agent, expiry.
- Roles:
  - `superadmin`: everything, including staff management.
  - `engineer`: admin console.
  - `support`: ops CRM (read customers, write notes).
  - `sales`: ops CRM and leads.
  - `finance`: ops subscriptions and plans.
- Tokens are signed with `STAFF_JWT_SECRET`, which must differ from the customer `JWT_SECRET`; each backend refuses to start without it. Tokens carry `aud: "voxera-admin"` or `aud: "voxera-ops"`, so a token from one console is rejected by the other, and each backend checks role on every route. Refresh tokens are httpOnly, SameSite=Strict cookies, rotated on every use.
- Every staff sign-in and write goes to the `staff_audit_logs` collection (who, console, action, target, IP). Five failed sign-ins lock the account for 15 minutes.
- The first superadmin is created with a CLI script (`pnpm --filter @voxera/admin-api staff:create`). There is no public sign-up.

## Running locally
```bash
pnpm dev:admin      # admin-api :4100 + admin-web :3100
pnpm dev:ops        # ops-api :4200 + ops-web :3200
pnpm staff:create --email you@company.com --name "You" --roles superadmin
```
The consoles need `STAFF_JWT_SECRET` and `STAFF_ENCRYPTION_KEY` in `.env` (see `.env.example`). In development Vite proxies `/api` to the console's backend. In production each backend serves its built `dist/`, so the refresh cookie stays same-origin.

## What each console does today
- **Admin** (engineer):
  - Platform health: Mongo, Redis, and every service's `/health`.
  - Queues: counts, pause and resume, and long-running jobs.
  - Failed jobs: redacted data, retry, discard and retry-all.
  - Staff directory and staff audit log (superadmin).
- **Ops** (support, sales, finance):
  - Overview.
  - Customers: search, detail, subscriptions, members and internal notes. Finance can set Enterprise limit overrides.
  - Support tickets: assign, set status and priority, comment.
  - Leads pipeline (sales).
  - Plan catalogue with local pricing.
  - Feature flags (superadmin writes).

## Migration steps
1. ✅ Extract `@voxera/db`. Models move out of `apps/api/src/database/models`, and imports change to `@voxera/db/models/<name>.model`. No behaviour change.
2. ✅ Add `@voxera/staff-auth` and the `StaffUser` and `StaffSession` models.
3. ✅ Add `admin-api`, moving the routes from `/api/v1/admin` (health, queues, DLQ, system, regions, data platform), and `admin-web` with the same screens.
4. ✅ Add `ops-api` and `ops-web`:
   - Feature flags move here; the customer API keeps evaluating them.
   - Plan and pricing config.
   - The CRM: customers (organizations, owners, subscriptions, usage), notes, support tickets and leads.
5. ✅ Once admin-web reaches parity, remove `apps/web/app/admin` and `/api/v1/admin` from the customer apps, and retire `platformRole=platform_admin`.

## Still to do
- Deployment: add admin and ops services to `render.yaml` and Docker, on internal domains behind an IP allowlist or VPN.
- Remove the unused `platformRole` field from the user model and types once no data depends on it. Nothing grants access through it any more.
- Ops plan pricing is read-only; prices still change through code.
