# Vendor Implementation Plan

**Date:** 2026-11-28 · **Status:** foundation, admin Vendors area and X metering built (see section 6) · **Follows:** [vendor-evaluation.md](vendor-evaluation.md) (which vendors, what they cost) · [completion-plan.md](completion-plan.md) (Sprints A–C)

This plan covers how each vendor gets wired into Voxera once it's signed: what we build, where in the code, what "done" means, and how long it takes. It covers every vendor we need. Some are integrations into the product; others are operational (SOC 2, pen test, app stores) but still need engineering work.

---

## 1. Rules every vendor integration follows

1. **Behind an interface.** Each vendor category gets a small interface with one adapter per vendor, plus a fake adapter for tests and local development. Switching from Webz.io to NewsAPI.ai, or Modash to HypeAuditor, is a config change, not a rewrite.
2. **Off until configured.** No key, no feature: the UI explains what's missing instead of failing. (Trustpilot, Yelp and the data partner already work this way.)
3. **Metered and capped per organization.** Every paid call records its usage and cost against the organization. Each plan has a monthly allowance. Past the allowance, the feature stops with a clear message instead of running up our bill.
4. **Fail soft.** Timeouts, retries with backoff, and a circuit breaker per vendor. When a vendor is down, the feature shows "temporarily unavailable" and the admin monitor alerts us.
5. **Data rules match the contract.** Cache and retention periods per vendor are set in code (for example Yelp at 24 hours). Vendor data is deleted when an organization is purged.
6. **Paperwork in step with code.** When a vendor goes live:
   - Add it to the sub-processor list on the public Privacy page.
   - Add it to the SOC 2 vendor register (`docs/compliance/vendors.md`).
   - Put its keys in the Render env groups, never in the repo.

---

## 2. Foundation: vendor usage and spend (build first)

**Why:** X is now pay-per-use, Modash charges per credit, and Webz.io charges per result. Without metering, one busy organization can cost more than it pays.

| Part | What | Where |
|---|---|---|
| Usage records | Each record holds the organization, vendor, unit (call, result, credit, post, post with link), quantity, estimated cost and time. Monthly totals live in Redis for fast checks. | New `packages/db/src/models/vendor-usage.model.ts`; `apps/api/src/common/vendors/usage.ts` |
| Allowances | `VENDOR_ALLOWANCES[plan][vendor]` gives units per month for each plan; Enterprise can override per organization (like `limitOverrides`). | `packages/constants/src/geo-pricing.ts`; `entitlement.service.ts` |
| Guard | `await vendorBudget.reserve(org, 'x', 'post_with_link', 1)` throws a plan-limit error when the allowance is used up; `record()` afterwards with the real quantity. | `apps/api/src/common/vendors/usage.ts` |
| Health | One service check per vendor (latency, error rate), using the existing monitor and Slack alerts. A circuit breaker opens after repeated failures. | `apps/admin-api` monitor; `apps/api/src/common/vendors/breaker.ts` |
| Spend view | Part of the admin Vendors area (section 2A). | `apps/admin-api`, `apps/admin-web` |
| Customer view | Billing → Usage shows each organization its allowance and what it has used. | `apps/web/app/(app)/settings/billing/usage` |

**Done when:** a test organization over its allowance gets a clear plan-limit message, and its spend shows in the admin Vendors area.
**Effort:** 2 ew.

---

## 2A. Admin panel: Vendors (control, bills, usage, value)

One place in the admin console (`apps/admin-web`, backed by `apps/admin-api`) to run every vendor:
- switch each vendor on or off, now or at a set time;
- choose which vendor is active for each job;
- see bills and spend;
- judge whether each vendor is worth what we pay.

### What each vendor page shows

The list page has one row per vendor:
- Status: On, Off, Scheduled, Failing.
- The job it does (listening, discovery, push…).
- Spend this month against its budget.
- Health.
- Next bill due.
- Value score.

Selecting a vendor opens these tabs:

| Tab | What you can see and do |
|---|---|
| **Control** | Switch on or off now. **Schedule** a switch for a date and time (for example "turn on Webz.io on 1 Jan 09:00 IST"), or a recurring window (for example run a costly sync only at night). **Rollout:** all organizations, chosen plans only, or a list of organizations to try it first. **Active vendor and fallback order** for each job (for example listening: Webz.io first, NewsAPI.ai if Webz.io fails). **Kill switch:** off immediately; customers see "temporarily unavailable", never an error. |
| **Keys** | Add or rotate API keys and secrets, stored encrypted (same AES-GCM as staff 2FA secrets). Only the last 4 characters are ever shown. Environment variables still work as a fallback, so nothing breaks during the move. |
| **Usage** | Calls and billable units per day, cost so far this month, forecast for the month end, and top organizations by usage. Comes from the usage records in section 2. Alerts at 50%, 80% and 100% of the monthly budget. |
| **Bills** | Each invoice: number, period, amount, currency, due date, status (**pending, paid, overdue, disputed**) and PDF. **Reconciliation:** the invoice compared with what we metered; a gap over 10% is flagged. Contract details: plan, start and renewal dates, notice period, price-lock end. Overdue bills and renewals within 30 days show at the top of the list and go to Slack. We don't store payment card details; payment happens in each vendor's own portal or through accounts. |
| **Value** | A scorecard per vendor (see below) showing whether it is earning its cost, plus a monthly note and 1–5 rating from the team. |
| **History** | Every change (switches, schedules, key rotations, budget changes, invoice edits), with who made it and when, from the staff audit log. |

### How "is it helpful" is measured

Each integration records a few outcome events, so the scorecard compares cost with results rather than relying on opinion:

| Vendor | Reliability | Output we measure | Value signal |
|---|---|---|---|
| Listening (Webz.io / NewsAPI.ai) | Uptime, errors, p95 latency | Mentions returned per stream, % duplicates removed, languages covered, % marked "not relevant" by users | Mentions acted on (replied, added to a report, triggered an alert); **cost per useful mention** |
| X | Publish failures caused by X | Posts and reads billed | **Cost per X post**; engagement on X posts compared with their cost |
| Influencer discovery (Modash) | Errors, latency | Searches, profiles viewed, credits used | Creators added → collaborations → clicks and revenue (from influencer results); **cost per creator added** |
| Translation (Crowdin + agency) | Turnaround per batch | Strings delivered, review rejections, placeholder errors | Untranslated count going down; usage by language |
| Firebase push | Delivery success rate | Pushes sent | Approvals done from the notification |
| Trustpilot / Yelp | Sync errors | Reviews synced | Replies sent from Voxera |
| SOC 2 platform, pen test | none (not called by the app) | Controls passing; open findings by severity | Deals where the report was asked for (entered by sales) |

The **value score (0–100)** combines:
- reliability (30%);
- output quality (30%);
- outcomes per unit of cost (40%).

Below 50 for two months in a row, the vendor is flagged for review at renewal. Weights are editable.

The **customer side** of the quality signal costs little to build:
- a "not relevant" button on mentions and discovery results;
- an "add to list" event.

Both already fit the existing pages.

### Who can do what

| Staff role | Rights |
|---|---|
| `superadmin` | Everything; the only role that can switch on a vendor with no budget set. |
| `engineer` | Switches, schedules, keys, fallback order, health. |
| `finance` | Bills, contracts, budgets; read usage and value. |
| `sales` and `support` | No access: the admin console stays closed to them. If they need vendor status for customers, it can go on the ops console later. |

Switching on a **paid** vendor or **raising its budget** needs a second staff member to approve, the same rule we use for ad spend. Every action needs the staff 2FA session and goes to the audit log.

### How it works

| Part | Where |
|---|---|
| Models: `VendorConfig` (on or off, schedule, rollout, fallback order, encrypted keys, budget), `VendorInvoice`, `VendorContract`, `VendorScore` (monthly snapshot), plus `VendorUsage` from section 2 | `packages/db/src/models/vendor-*.model.ts` |
| Vendor registry in the API: reads `VendorConfig` (cached 30 seconds, refreshed at once through Redis when an admin changes something), picks the active vendor and fallback for each job, applies the rollout rules | `apps/api/src/common/vendors/registry.ts` |
| Scheduled switches: a worker job every minute applies due schedules and posts to Slack | `apps/worker` scheduler (same pattern as the existing jobs) |
| Bill pulls: where the vendor has a usage or billing API (Webz.io usage, Modash credit balance, X usage), a daily job fetches it; everything else is entered by finance with the PDF attached | `apps/admin-api/src/modules/vendors/` |
| Admin pages: Vendors list, vendor detail tabs, "Bills due" and "Renewals" on the admin Overview | `apps/admin-web/src/pages/vendors*.tsx` |

**Effort:**

| Piece | Effort |
|---|---|
| Control, keys and registry | 2.5 ew |
| Bills, contracts and reconciliation | 2 ew |
| Usage pages (on top of section 2) | 1 ew |
| Value scorecard and outcome events in each integration | 2 ew |
| **Total** | **7.5 ew** |

**Done when:**
- an engineer schedules Webz.io to turn on at a set time, and it does;
- switching it off mid-day shows customers "temporarily unavailable";
- finance marks an invoice paid and sees the gap from metered usage;
- each vendor shows a value score for last month.

---

## 3. Per-vendor plans

Ordered by when each can start. Most can start before the contract is signed, using the fake adapter.

### 3.1 X (pay-per-use API): start now, no contract needed

| | |
|---|---|
| Setup | X developer account on pay-per-use; top up credits; set a spend cap in the X console. Env: existing X keys. |
| Build | Wrap the X client so every call goes through the guard: posts (with or without a link, detected from the text and the link field), reads (listening, inbox, metrics). Default allowances per plan, to be confirmed by leadership. Starting proposal: Free 0, Pro 300 posts, Business 1,500 posts, Enterprise custom; reads only on Business and above. |
| Where | `packages/social/src/providers/x/x-client.ts`, `x.adapter.ts`; `listening-search.ts` (the X listening paths) |
| Product | Compose shows "X posts left this month" when X is selected. Listening on X is labelled as using the allowance. |
| Done when | Posts and reads are metered with the right unit; a capped organization can't post to X and sees why. |
| Effort | 1 ew, after the foundation |

### 3.2 Firebase, Apple and Google developer accounts (push and app stores)

| | |
|---|---|
| Setup |  - Create a Firebase project.<br>  - Add the iOS APNs key and the Android app.<br>  - Apple Developer Program ($99/year).<br>  - Google Play Console ($25 once). |
| Build |  - CI writes `google-services.json` and `GoogleService-Info.plist` from secrets at build time (never committed).<br>  - Set `FIREBASE_SERVICE_ACCOUNT_JSON` in Render for the API.<br>  - Release signing for Android from a CI secret. |
| Where | `apps/mobile/android/app/build.gradle` (already skips Firebase when the file is missing); CI workflow; `render.yaml` |
| Done when | A real approval push reaches an iPhone and an Android phone, and Approve works from the notification (E13). |
| Effort | 0.5 ew |

### 3.3 V4 SOC 2 platform (Sprinto or Vanta): sign first

This is mostly operations, but these are the engineering pieces:

| Control area | What engineering builds or sets up |
|---|---|
| Integrations | Connect GitHub, AWS (S3), MongoDB Atlas, Vercel and Google Workspace. Render probably isn't supported, so add a monthly evidence export (deploy log, env access list) to `docs/compliance/evidence/`. |
| Access reviews | Admin console export of staff users, roles, 2FA status and last login (CSV), plus the same for workspace owners. The platform asks for this quarterly. |
| Change management | Protect `main` (reviews required, CI must pass, no force-push); a PR template with a risk and rollback section; a release log. |
| Vulnerability management | Dependabot (or Renovate) and `pnpm audit` in CI; container and secret scanning; a fix-by policy: critical 7 days, high 30 days. |
| Logging and backups | Show the retention of audit logs (staff audit, workspace audit); restore drill evidence (E12). |
| Laptops | The MDM / agent from the platform on every engineer's machine (not code). |

**Done when:** the platform's dashboard shows the engineering controls passing.
**Effort:** 1.5 ew engineering, plus founder time on policies.

### 3.4 V1 listening data (Webz.io; NewsAPI.ai as fallback)

| | |
|---|---|
| Interface | `ListeningSource.search({ query, kinds: news\|blogs\|forums\|reviews, languages, since, limit })` returns mentions. Adapters: `webz`, `newsapiai`, the existing `generic` (today's `DATA_PARTNER_URL` contract) and `fake`. Chosen by `LISTENING_PROVIDER`. |
| Where | New `apps/api/src/modules/listening/sources/`; `data-partner.service.ts` becomes the `generic` adapter. Callers in `listening-search.ts` (news, blogs, forums) switch to the interface. |
| Cost control | Each stream keeps a `since` cursor, so we only pay for new results. Results are deduplicated by URL hash. Identical queries share a 15-minute cache across organizations. Results count against the allowance. |
| Data | Store snippet, URL, source, language and published time; store full text only where the contract allows; retention per contract (default 90 days). Language filter includes Hindi and the other Indian languages. |
| Tests | Recorded vendor responses (fixtures) for each adapter; cursor and dedupe tests. |
| Done when | A test brand's stream shows news, blog and forum mentions with spike alerts; usage is metered (E16). |
| Effort | 1.5 ew |

### 3.5 V5 penetration test (CERT-In empanelled firm)

| | |
|---|---|
| Before | Staging with production-like settings (U2). A seed script creates two test organizations with every role, for cross-tenant tests. Tester accounts, including staff accounts for both consoles. Tester IPs allowlisted. A written scope and rules of engagement. |
| Where | `scripts/seed-pentest.ts`; staging env group |
| During | Freeze staging deploys during the window; an engineer on call for questions. |
| After | Each finding becomes an issue with a severity and a due date (critical 7 days, high 30 days, medium next sprint). Retest. Publish the letter of attestation for customers. |
| Done when | The retest shows no open critical or high findings. |
| Effort | 0.5 ew to prepare; fixes unknown until the report (budget 2 ew) |

### 3.6 V2 influencer discovery (Modash)

| | |
|---|---|
| Interface | `CreatorDataProvider.search(filters)`, `.profile(id)`, `.audience(id)`. Adapters: `modash`, `fake`, with room for `hypeauditor`. Chosen by `CREATOR_DATA_PROVIDER`. |
| Where | New `apps/api/src/modules/influencers/discovery/`; routes added to `influencer.routes.ts`; a Discover tab on `/influencers` |
| Filters | Network, niche or keywords, follower range, engagement rate, creator location, audience country, fake-follower ceiling |
| Cost control | Searches and audience reports use credits. Plan allowances: proposed Business 50 searches and 20 reports a month, Enterprise custom. Profiles cached for the period the contract allows (target 30 days). |
| Product | "Add to list" creates an influencer marked `source: modash` with the external id, so their metrics can be refreshed later. |
| Done when | A Business workspace searches real creators and adds one to a campaign (E11). |
| Effort | 3 ew |

### 3.7 V3 translation (Crowdin plus an agency)

| | |
|---|---|
| Restructure | Move translations from TypeScript objects (`en.ts`, `screens.ts`, `packs*.ts`) to one JSON file per language (`apps/web/lib/i18n/locales/{en,hi,…}.json`). Generate the `MessageKey` type from `en.json`. The existing tests (full coverage for es/pt/fr/hi, placeholders kept, CI ratchet) keep working. |
| Sync | `crowdin.yml`: CI uploads `en.json` on each merge to `main`; Crowdin opens a pull request with translations. A CI check rejects translations that drop a `{placeholder}`. |
| Help articles | Help article text moves to the same files, keyed by article and section, so the agency translates them too. |
| Mobile | The mobile app has no translations yet. Same JSON files, through a small `t()` for React Native. Scheduled after web; adds 1 ew. |
| Done when | All 12 languages come from Crowdin; native review is done for hi, es, pt and fr; a visual check of 10 key screens per language passes (E15). |
| Effort | 1.5 ew (web) + 1 ew (mobile) |

### 3.8 Trustpilot integration partner

| | |
|---|---|
| Setup | Apply to the Trusted Integration Program. After approval, partner credentials go in `TRUSTPILOT_API_KEY` and `TRUSTPILOT_API_SECRET`. |
| Build | Adjust the connect flow to the partner requirements (branding, scopes, review-invitation rules if any). The flow is already built (E4). |
| Done when | A customer on a Trustpilot plan with API access connects and replies to a review. |
| Effort | 0.5 ew, after approval |

### 3.9 Yelp (paid API): only as an add-on

| | |
|---|---|
| Setup | Yelp Fusion plan, only once the add-on is priced (E8). |
| Build | Allow `addYelpSource` only for organizations with the Yelp add-on; count calls against the allowance. The 24-hour purge is already in place. |
| Effort | 0.5 ew, together with E8 |

---

## 4. Order and timeline

| Weeks | Engineering | Waiting on |
|---|---|---|
| 1–2 | Foundation (usage, allowances, health); admin Vendors: control, keys and registry; X metering; Firebase and CI secrets | Leadership: X allowances per plan; Firebase and app store accounts (U8) |
| 2–4 | Admin Vendors: bills, usage pages; SOC 2 engineering controls; listening adapter against the fake, then Webz.io | V4 signed (week 2); V1 signed |
| 4–6 | Admin Vendors: value scorecard; pen test preparation; Crowdin restructure and sync | Staging (U2); V3 tool chosen |
| 6–9 | Influencer discovery; pen test fixes | V2 signed; pen test report |
| 9–10 | Mobile translations; Trustpilot partner changes; load the agency's translations | Agency delivery; Trustpilot approval |
| With E8 | Yelp add-on | Decision 4 |

**Total engineering: about 22.5 ew**, plus pen-test fixes (budget 2 ew). Some of this was already in Sprint C (E11, E13, E15, E16 ≈ 6.5 ew). New on top of the completion plan: about 16 ew: the foundation, the admin Vendors area (7.5 ew), X metering, SOC 2 controls and the translation restructure. With 2 engineers that's about 8 calendar weeks.

## 5. Decisions needed before we start

1. **X allowance per plan**, and whether extra X usage is sold or simply blocked (section 3.1).
2. **Influencer credits per plan** (section 3.6).
3. **Listening results per plan** per month (section 3.4).
4. Whether **Yelp** is offered at all in year 1.
5. **Monthly budget per vendor** for the admin Vendors area, and who the second approver is for switching on a paid vendor.

Proposed defaults are written into each section. With an answer to 1, the foundation and X metering can start this week.

## 6. Build status (2026-11-29)

| Part | Status |
|---|---|
| Vendor catalog, allowances, scoring | Built: `packages/constants/src/vendors.ts` |
| Models: config, daily usage, invoices, scores; key encryption (`VENDOR_SECRETS_KEY`) | Built: `packages/db` |
| API registry: on/off, rollout, daily window, hard budget cap, circuit breaker, fallback order, keys (console first, env fallback), cache refreshed through Redis | Built: `apps/api/src/common/vendors` |
| Metering wired in | X publishing (allowance check before posting; posts with links priced higher), generic listening partner, Trustpilot, Yelp, Firebase push |
| Worker tick | Every minute: scheduled switches; every 15 minutes: budget alerts (Slack) and score snapshots |
| Admin console: Vendors list, Needs attention, detail tabs (Control, Keys, Usage, Bills, Value, History) | Built. Finance can sign in to the admin console and sees only Vendors; sales and support stay out |
| Two-person rule | Switching on a paid vendor (now or by schedule) and raising a budget need a second person |
| Phase 2: listening adapters | Built: `apps/api/src/modules/listening/sources` (Webz.io, NewsAPI.ai, generic partner). They follow the order and fallback set in Vendors, only fetch results newer than the stream's last run, store each article once (id from the normalised URL) and share one paid call per query for 15 minutes. Webz.io and NewsAPI.ai stay off until a key is saved and an admin switches them on. "Review sites" added as a stream source. Tested against recorded responses only, not the live APIs |
| Phase 2: SOC 2 engineering controls | Built: CI "Dependency and secret scan" job (audit gate `scripts/security/audit-check.mjs` with reviewed exceptions in `security/audit-allowlist.json`, Gitleaks), Dependabot, PR template with risk and rollback, staff access-review export (admin → Staff), Render evidence script, vendor register `docs/compliance/vendors.md`. Dependency fixes: patched mongoose, joi, postcss, body-parser, proxy-addr, compression, shell-quote, source-map-js, grpc-js (80 → 66 advisories; high/critical only in next and zod). Next's image optimizer switched off and blocked (critical advisories) until the Next 15 upgrade. **Branch protection not applied: GitHub only allows it on private repositories with GitHub Pro or Team (API returned 403 on 2026-11-28). Run `scripts/compliance/protect-main.sh` after upgrading the account or moving the repo to an organization on Team** |
| Phase 3: pen test preparation | Built: `apps/api/src/scripts/seed-pentest.ts` (two organizations with all 7 roles, sample data, 4 staff accounts; refuses without `PENTEST_SEED_ALLOWED=true` or against production URLs), `tenant-isolation-check.ts` (20 cross-tenant and role checks), scope and rules of engagement in `docs/security/pentest-scope.md`. The check found and we fixed two endpoints that answered 200 (empty) instead of 404 for another organization's records (inbox messages, creator collaborations); 20/20 locally |
| Phase 3: Crowdin | Built: translations moved to `apps/web/lib/i18n/messages/<language>.json` and help articles to `apps/web/lib/help/messages/<language>.json` (help panel now follows the user's language with English fallback); `crowdin.yml` and `.github/workflows/crowdin.yml` (upload English on merge, daily PR with approved translations); `scripts/i18n-check.mjs` rejects stray keys, empty strings and broken placeholders. Needs `CROWDIN_PROJECT_ID` and `CROWDIN_PERSONAL_TOKEN` repository secrets |
| Phase 4: creator discovery (Modash) | Built: `apps/api/src/modules/influencers/discovery` (Modash search, audience report, location lookup) and an Influencers → Discover tab. Searches are cached for 24 hours (a repeat is free), audience reports are shared across organizations for 30 days, and each plan has a monthly allowance (Business 50 searches / 20 reports, Enterprise 300 / 100) shown above the form. "Add to list" saves the creator once per workspace with credibility and top audience countries, and counts as a `creator_added` result on the Vendors value tab. Modash stays off until a key is saved and an admin switches it on. Tested against a local fake of the Modash API (`MODASH_API_BASE`), not the live API |
| Phase 5: mobile translations | Built: the mobile app reads `apps/mobile/src/i18n/messages/<language>.json` (367 strings moved out of every screen, preview warnings included); es, pt, fr and hi are complete; the 7 regional languages start with the 47 strings shared with the web app and fall back to English. Settings has a language picker (each language in its own script) and the app redraws in the new language. The files are in `crowdin.yml` and the CI translation check; a mobile test fails if a screen gets an English label again. Not yet checked on a device |
| Phase 5: Trustpilot partner changes | Built: Trustpilot and Yelp keys saved in admin → Vendors → Keys now work (they only read env vars before; env stays the fallback); Trustpilot attribution under connected sources and "Read on Trustpilot" on each review. The rest of the partner requirements (branding rules, invitation rules, if any) need the program's approval letter |
| Phase 5: loading the agency's translations | Built: `pnpm --filter @voxera/web i18n:import <file-or-folder>` takes the agency's CSV (key, optional target and English, one column per language) or `<lang>.json` files for the web UI, help articles or mobile; it skips stray keys, empty strings, broken {placeholders} and stale strings (English changed since translation), reports what was added or updated, and supports `--dry-run`. The agency's files themselves haven't arrived |
| E8: add-on billing (Yelp as an add-on) | Built: `ADDON_CATALOG` (Listening Plus $199, Creator discovery $149, Yelp reviews $29 a month, matched to competitors in pricing-benchmark.md; PPP and INR prices like the plans). Entitlements add the add-ons' features and vendor allowances (for example Creator discovery gives a Pro organization Discover with 300 searches and 100 reports). Stripe: a line item on the plan's subscription, charged now and prorated, removed with a credit; Stripe webhooks switch off add-ons removed in Stripe. Razorpay: a one-time payment for the rest of the plan period. Billing has an Add-ons section. Yelp only works with the Yelp reviews add-on. Prices are our proposal until leadership confirms decision 4. Checked in the browser against a local fake of Stripe (`STRIPE_API_BASE`), not Stripe test mode |
| Leftovers | Built: vendor usage pulls every 6 hours (X project usage, NewsAPI.ai tokens, Modash credits) shown on admin → Vendors → Bills next to our metering, flagged when more than 10% apart; invoices themselves still come by email (no vendor offers them by API). "Not relevant" on listening mentions hides them and counts against the vendor that found them (and "Send to inbox" counts as useful). X reads are metered per post returned in listening search, the X studio post list and post insights, against the plan's X read allowance. The X usage pull needs an app bearer token in admin → Vendors → X → Keys. Response formats checked against recorded examples, not live keys. Next 15 and zod 4 upgrades done |

