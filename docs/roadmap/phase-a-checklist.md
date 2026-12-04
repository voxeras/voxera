# Phase A checklist: ship what's built

**Part of:** [remaining-work-plan.md](remaining-work-plan.md) · **Updated:** 2026-12-04

| # | Task | Status |
|---|---|---|
| A1 | PR #2 merged into `main`, CI green | ✅ Done (merged 2026-11-29) |
| A2 | Branch protection on `main` | ⏳ Needs GitHub Pro or Team (API returns 403 on the free plan) |
| A3 | Staging on Render (+ web on Vercel) | ⏸ Postponed (decided 2026-11-29): a separate staging environment will be set up later. Blueprint and steps below are ready for then. |
| A4 | Alerts, test keys and tokens on staging | ⏸ Postponed with A3 |
| A5 | Company details + lawyer review of legal pages | 🟡 Dummy details in use for development (decided 2026-11-29); real details and lawyer review later. Must be done before production launch and before submitting network reviews (B1–B2). |
| A6 | Leadership decisions 1–4 | ✅ Decided 2026-12-04: all defaults kept (see the decision record below). Still to name: the finance second approver. |

When A3–A5 are done, this must pass:

```bash
node scripts/staging/check-staging.mjs --api <staging API URL> --web <staging web URL> --admin <staging admin URL> --ops <staging ops URL> --strict-legal
```

---

## A2. Branch protection

1. Upgrade the GitHub account to Pro (or move the repo to an organization on Team).
2. Run the script (requires `gh` signed in as a repo admin):

```bash
scripts/compliance/protect-main.sh
```

It requires a pull request with one approval, the CI checks ("Typecheck, lint, test, build" and "Dependency and secret scan") to pass, and blocks force-pushes and deletion of `main`.

---

## A3. Staging

### 1. Data stores (create first; you need their URLs)

| What | Where | Notes |
|---|---|---|
| MongoDB | MongoDB Atlas, a **separate** cluster or project from production | Note the `mongodb+srv://…` URI. Turn on backups (C2 restores one). |
| Redis | Render Key Value (or Upstash) | Note the `redis://…` URL. |
| File storage | A separate S3 bucket (or R2) | Bucket, region, access key, secret. |

### 2. The `staging` branch

```bash
git checkout main && git pull
git push origin main:staging
```

Render deploys staging from this branch. Merge `main` into `staging` when you want staging updated.

### 3. Render blueprint

Render → New → Blueprint → this repo → `render.staging.yaml`. It creates four services and three environment groups:

| Service | What it is |
|---|---|
| `voxera-api-staging` | API |
| `voxera-worker-staging` | Background jobs (publishing, syncs, vendor tick) |
| `voxera-admin-staging` | Admin console (engineering, finance) |
| `voxera-ops-staging` | Ops console (support, sales) |

Render asks for every value marked `sync: false`. Fill in what you have; leave the rest empty (those features say what's missing instead of failing).

**Generate these yourself** (never reuse production values):

| Variable | How |
|---|---|
| `ENCRYPTION_KEYS` | `{"1":"<64 hex>"}` with `openssl rand -hex 32` |
| `STAFF_ENCRYPTION_KEY` (group `voxera-staff-auth-staging`) | `openssl rand -hex 32` |
| `VENDOR_SECRETS_KEY` (group `voxera-vendor-secrets-staging`) | `openssl rand -hex 32` |
| `JWT_SECRET` on admin and ops | Copy the API's generated `JWT_SECRET` |
| `INTERNAL_WORKER_SECRET` on the worker | Copy the API's generated value |

**URLs:** `API_URL` = the API's Render URL; `WEB_URL` and `CORS_ORIGIN` = the staging web URL (below); `ADMIN_WEB_ORIGIN`, `ADMIN_PUBLIC_URL`, `OPS_WEB_ORIGIN` = each console's own URL; `OPS_API_URL` = the ops URL.

### 4. Web app on Vercel

In the existing `voxera-web` Vercel project:

1. Settings → Git: add `staging` as a branch with its own domain (e.g. `staging.<your-domain>`), or use the branch's preview URL.
2. Settings → Environment Variables, scoped to the **`staging` branch only**:
   - `NEXT_PUBLIC_API_URL` = the staging API URL
   - The five `NEXT_PUBLIC_LEGAL_*` / `*_EMAIL` values from A5
3. Redeploy the `staging` branch.

### 5. Staff accounts with 2FA

From your machine, pointed at the **staging** database:

```bash
MONGODB_URI='<staging URI>' pnpm --filter @voxera/admin-api staff:create -- --email you@company.com --name "You" --roles superadmin
```

It prompts for the password (never pass it as an argument). Sign in to the admin console; it asks you to set up 2FA. Then invite the rest of the team from Admin → Staff with the right roles (engineer, finance, support, sales).

### 6. Check it

Run the staging check (top of this page). Everything under API, Web, Admin and Ops should pass. Legal shows warnings until A5 is done.

---

## A4. Alerts, test keys and tokens

| Where | Variable / setting | Value |
|---|---|---|
| API and ops (staging) | `ALERT_SLACK_WEBHOOK_URL` | A Slack incoming webhook for a `#voxera-staging-alerts` channel. API: vendor budget alerts. Ops: support SLA breaches. Admin already uses it for up/down alerts. |
| Group `voxera-integrations-staging` | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY` | **Test mode only** (`sk_test_…`). Webhook endpoint: `<staging API>/api/v1/webhooks/stripe`, events `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`. |
| Same group | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | **Test mode** (`rzp_test_…`). |
| Same group | Network app IDs and secrets (Meta, Instagram, LinkedIn, X, YouTube, TikTok) | Development-mode apps. Redirect URIs point at the staging API (each app's `*_REDIRECT_URI`). |
| Same group | `FIREBASE_SERVICE_ACCOUNT_JSON` | From the Firebase project (B7), one line. |
| Same group | `GOOGLE_AI_API_KEY` (or `OPENAI_API_KEY` on the API) | For AI images and AI answers. |
| Admin console → Vendors → X → Keys | App bearer token | Only for pulling X usage numbers. |
| Admin console → Vendors → each vendor → Keys | Webz.io / NewsAPI.ai, Modash, Trustpilot, Yelp keys | As contracts are signed (B6). Then switch the vendor on (paid vendors need a second person to approve). |

---

## A5. Company details and legal review

**For now (2026-11-29):** development uses clearly marked dummy values (`Voxera Demo Company (dummy)`, `example.com` emails), set in `.env` and `.env.example`. Don't set them in production. The staging check warns while dummy details are still shown, and `--strict-legal` fails on them.

These show on `/privacy`, `/terms` and `/data-deletion`. Until set, the pages show `[placeholders]` (the staging check warns).

| Variable | What to put | Example format |
|---|---|---|
| `NEXT_PUBLIC_LEGAL_ENTITY` | Registered company name | `Voxera Technologies Private Limited` |
| `NEXT_PUBLIC_LEGAL_ADDRESS` | Registered office address | Street, city, state, PIN, country |
| `NEXT_PUBLIC_PRIVACY_EMAIL` | Privacy / grievance officer contact | `privacy@<your-domain>` |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Customer support | `support@<your-domain>` |
| `NEXT_PUBLIC_GOVERNING_LAW` | Law and courts for the terms | `the laws of India; courts of <city>` |

Set them in Vercel for **staging and production**. Then send the lawyer:

- The three pages (staging URLs) and the source: `apps/web/app/(legal)/privacy`, `terms`, `data-deletion`.
- What to check: DPDP Act 2023 (India) and GDPR coverage, the 30-day deletion grace period, data kept for billing, Meta's data-deletion callback, subprocessors (list in [`docs/compliance/vendors.md`](../compliance/vendors.md)), the grievance officer requirement.
- After review, update the text and the `effectiveDate` in `apps/web/lib/legal.ts`.

Meta, TikTok and LinkedIn reviews (Phase B) need these pages live with real details.

---

## A6. Decision sheet

The numbers below are what the code enforces **today**. Confirm or change each one; changes are a small edit in the file shown.

### Decision 1: Team

| Question | Plan assumption |
|---|---|
| Who staffs Phases C–E? | 4 full-stack engineers, 1 mobile engineer, 1 designer, 1 PM or founder (from the gap plan) |
| Second approver for paid vendors and budget increases (admin console two-person rule) | Name a person with the **finance** role |
| On-call for staging alerts and support SLA breaches | Name a person per week |

### Decision 2: Vendor allowances per plan (per organization, per month)

File: `packages/constants/src/vendors.ts` (`VENDOR_ALLOWANCES`).

| Vendor | Unit | Free | Pro | Business | Enterprise |
|---|---|---|---|---|---|
| X | Posts (fair use) | 30 | 500 | 2,000 | 10,000 |
| X | Reads | 0 | 2,000 | 10,000 | 50,000 |
| News/blog/forum listening | Results | 0 | 10,000 | 50,000 | 250,000 |
| News/blog/forum listening | Calls | 0 | 3,000 | 15,000 | unlimited |
| Modash (creator discovery) | Searches | 0 | 0 | 50 | 300 |
| Modash | Audience reports | 0 | 0 | 20 | 100 |
| Yelp | Calls | Only with the Yelp reviews add-on (1,500) | | | |

Matched to competitors on 2026-11-29 (fair-use model, sized to our per-use costs); reasoning and sources in [pricing-benchmark.md](pricing-benchmark.md). Pro now includes 2,000 X reads.

### Decision 3: X spend

| Question | Default |
|---|---|
| X API tier / monthly spend cap | Set a monthly budget in admin → Vendors → X → Control, with "hard cap" on so X pauses at the limit |
| Budgets for other paid vendors | Set one per vendor in the same place; alerts fire at 50%, 80% and 100% |

### Decision 4: Add-ons and pricing

File: `packages/constants/src/addons.ts` (`ADDON_CATALOG`). Prices are per month; yearly is 10× monthly; other countries follow the plan pricing rules.

| Add-on | USD | INR | Available from | Gives |
|---|---|---|---|---|
| Listening Plus | $199 | ₹7,999 | Pro | +150,000 results, +20,000 calls and +10,000 X reads a month |
| Creator discovery | $149 | ₹5,999 | Pro | Turns on Discover; +300 searches and +100 audience reports |
| Yelp reviews | $29 | ₹999 | Business | Yelp review sources; 1,500 calls a month |

Prices matched against Sprout, Agorapulse, Modash and Birdeye on 2026-11-29 (see [pricing-benchmark.md](pricing-benchmark.md)). Still to settle: offer Yelp at all in year 1 (the gap plan's decision 4)?

### Decision record

**2026-12-04, decided by the founder: keep all defaults.** No code change is needed; `vendors.ts` and `addons.ts` already enforce these values.

| # | Decision | Outcome |
|---|---|---|
| 1 | Team | Plan assumption kept (4 full-stack, 1 mobile, 1 designer, 1 PM or founder). On-call follows the incident runbook default: engineering lead primary, founder backup. ⬜ Name the person with the **finance** role who is second approver for paid vendors and budget increases. |
| 2 | Vendor allowances | Kept as in the table above |
| 3 | X spend | Monthly budget with hard cap on, set in admin → Vendors → X → Control when the X paid tier is bought (B3); a budget per paid vendor with alerts at 50/80/100%. ⬜ Enter the amounts in the admin console. |
| 4 | Add-ons and pricing | Kept: Listening Plus $199 / ₹7,999, Creator discovery $149 / ₹5,999, Yelp reviews $29 / ₹999 (Business and up); yearly 10× monthly. Yelp is offered in year 1. |

Revisit allowances and prices after three months of real usage data (vendor usage pulls and add-on sales).
