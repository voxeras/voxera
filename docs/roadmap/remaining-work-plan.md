# Remaining Work Plan: from "built" to "launched and enterprise-ready"

**Date:** 2026-11-29 (pending list updated 2026-12-04) · **Follows:** [competitive-gap-plan.md](competitive-gap-plan.md), [completion-plan.md](completion-plan.md), [vendor-implementation-plan.md](vendor-implementation-plan.md) · **Branch:** `main` (PR #2 merged 2026-11-29)

Every engineering item in the competitive gap plan is built and tested. What's left is mostly outside the code: network approvals, vendor keys, staging, compliance, and decisions. This file lists all of it, then puts it into phases.

**Owners:** **F** = founder or PM, **E** = engineering, **V** = an outside vendor.

---

## 0. Pending work (updated 2026-12-08)

The single list of everything still open. Details and dependencies are in sections 1–2 and the phase checklists.

**Where things run now (2026-12-08):** the backend runs for free on the founder's Mac
(`deploy/vm/local.sh`, Docker + Cloudflare quick tunnels); the web app on Vercel
(`voxera-web-nine.vercel.app`) is connected to it and redeploys automatically when the tunnel
address changes (`VERCEL_TOKEN` in `deploy/vm/.env`). The repository moved to
`voxeras/voxera`; Vercel is reconnected to it. Render is suspended (unpaid invoice).

### Founder: quick actions

| # | Item | Why |
|---|---|---|
| 1 | Let the background watcher run: System Settings → Privacy & Security → Full Disk Access → add `/bin/bash`, then `bash deploy/vm/local.sh watch-install` (or move the project out of Documents) | macOS blocks it from reading Documents; without it, run `local.sh check` yourself after the Mac wakes |
| 2 | Rotate the Vercel token (it was shared in chat): create a new one, delete the old one, update `VERCEL_TOKEN` in `deploy/vm/.env` | Security |
| 3 | Decide Render: pay the overdue invoice, or delete the services and keep the free local setup | Render workspace is suspended |
| 4 | Optional: a domain (~$10/year) + named Cloudflare tunnel for fixed addresses (`TUNNEL_TOKEN` in `.env`) | Stops address changes; needed for network OAuth callbacks and webhooks |
| 5 | Optional: PagerDuty or Opsgenie key for phone paging (`PAGERDUTY_ROUTING_KEY`) | Outages page a phone, not just Slack |
| 6 | Optional: delete the unused `voxera-api` Vercel project (its builds are already skipped) | Tidier account |

Done since the last update: Sentry project `voxera` created and `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` set on Vercel (production); GitHub Actions billing fixed; Vercel reconnected to `voxeras/voxera`.

### Founder: do now (nothing blocks these)

| # | Item | Unblocks |
|---|---|---|
| 1 | Name the **finance** second approver for paid vendors and budget increases (A6) | Two-person rule in admin → Vendors |
| 2 | Sign the SOC 2 platform (Sprinto or Vanta) and book a pen-test firm (B5) | D1, D4, D6 |
| 3 | Sign the listening (Webz.io or NewsAPI.ai), Modash and translation contracts; send the agency the English files (B6) | C4, Phase E translations |
| 4 | Firebase project, Apple and Google developer accounts, Android upload key (B7) | C6, store launch |
| 5 | Freshdesk, HubSpot, Zendesk and Salesforce sandbox accounts (B8) | C3 |
| 6 | Buy the X paid tier; enter its monthly budget with hard cap in admin → Vendors → X; save the bearer token (B3) | C4 (X usage pull) |
| 7 | Apply to the Trustpilot partner program (B4) | Live Trustpilot |
| 8 | Upgrade GitHub to Pro or Team (or Team for the `voxeras` organization), then run `scripts/compliance/protect-main.sh` (A2) | Enforced reviews (change management policy) |
| 9 | Review and approve the 7 policy drafts in `docs/compliance/policies/` (D2) | D1, D6 |
| 10 | Send the Enterprise SLA draft to a lawyer, then publish it with the status page (D5) | Enterprise deals |
| 11 | Run the 60-minute tabletop exercise in the incident runbook (D3) | D3 done |
| 12 | Review and merge PR #10 into `main` | Everything since 2026-11-29 (policies, SLO report, error tracking, paging, free hosting, CI fixes) reaches `main` |

### Founder: postponed on purpose

| Item | Unblocks |
|---|---|
| Real company details in `NEXT_PUBLIC_LEGAL_*` and lawyer review of privacy, terms and deletion pages (A5) | All network reviews (B1–B2), production launch |
| Staging on Render and Vercel (A3), then alerts webhook and test keys on it (A4). $0 options are ready in [deploy/vm](../../deploy/vm/README.md): your own computer with Cloudflare Tunnel (`local.sh up`), or an Oracle Always Free VM | C1, C2 (real drill), C5, D4 |

### Engineering: can do now

Nothing left. Done 2026-12-04:

| Item | Result |
|---|---|
| Phase D PR | PR #10 |
| Monthly SLO report | Admin → SLOs; saved and posted to Slack on the 1st |
| Request-level API latency | Hourly histogram of every API request feeds the latency SLO |
| Error tracking | api, worker, admin, ops and web; on when `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` is set |
| SEV-1 paging | Outages page PagerDuty or Opsgenie and resolve on recovery; on when a key is set |
| Backup settings check | `scripts/dr/check-backups.mjs` (Atlas + S3, read-only) |
| Web strings | 100 more strings translated (es/pt/fr/hi); ratchet at 0 |
| Security advisories | 7 new high/critical fixed (React Router 7 in the consoles; patched cross-spawn, ws, websocket-driver, mongoose) |
| CI green again | Main job passing for the first time since September: the API tests hung when Jest ran in band (an open BullMQ/Redis connection and background work outliving test files); Gitleaks given PR read access; `voxera-api` Vercel builds skipped |
| Mobile end-to-end CI | iOS on `macos-15` with the newest Xcode, CocoaPods null-byte retry, Maestro driver timeout; Android disk cleanup; Metro bundle warmed before the flows (final run pending) |

### Engineering: when the blocker clears

| Item | Waiting for |
|---|---|
| Load tests (C1), real restore drill on an Atlas snapshot (C2) | Staging |
| Add-on purchase in Stripe and Razorpay test mode (C5) | Test keys (A4) |
| CRM sandbox checks (C3) | Sandbox accounts (B8) |
| Live vendor checks and spike thresholds (C4) | Vendor keys (B6), X tier (B3) |
| Push on real phones, TestFlight and Play internal testing (C6) | Accounts (B7) |
| Connect the compliance platform and fix failing controls (D1) | B5 |
| Pen test, fixes, retest (D4) | Staging, B5 |
| Run `scripts/dr/check-backups.mjs` on production and fix what it flags | Atlas read-only API key and AWS read access |

### Outside: waiting on others

| Item | Then (Phase E) |
|---|---|
| Meta, TikTok, LinkedIn and YouTube approvals (after A5) | Switch on publishing, messaging, hashtags, boosting, reviews |
| Trustpilot partner approval | Partner keys in admin, live connect and reply |
| Translation agency files | `i18n:import`, native review, layout fixes |
| Pen test report, SOC 2 Type I (D6) | Type II observation, enterprise sales letter |

---

## 1. What's left, by gap

| Gap | Built | What's left | Owner | Blocked by |
|---|---|---|---|---|
| **G1 Network approvals** (launch blocker) | Data-deletion callbacks, privacy, terms and deletion pages, review kit, TikTok compose controls, LinkedIn Page access behind a flag | Meta Business verification and App Review; TikTok Content Posting audit; LinkedIn Community Management and Advertising API applications; YouTube quota audit; buy the X paid tier | F | Legal pages reviewed (U3), production domain |
| **G2 Trust and compliance** | SSO key fix, audit log and hash chain, status page, access-review export, security CI (audit gate, Gitleaks, Dependabot), pen-test seed and isolation check | Compliance platform (Vanta or Drata) connected; written policies; incident runbook plus one practice run; uptime targets (SLOs); pen test and fixes; SOC 2 Type I report; Type II observation | F + V, E for fixes | Staging (for the pen test), budget |
| **G3 Listening data** | Webz.io, NewsAPI.ai and partner adapters, spike alerts, AI topics, weekly digest, Instagram hashtag search, "Not relevant" feedback | Live Webz.io or NewsAPI.ai key, a check on real volume, spike thresholds tuned; Instagram hashtags after Meta approval | V, E | Vendor key, G1 |
| **G4 Inbox automation** | Rules, opening hours, away messages, routing, SLAs, AI answers, multi-step chatbot flows with Messenger and Instagram buttons | Live run on a real Facebook Page | E | G1 (Meta messaging) |
| **G5 CRM and helpdesk** | Zendesk two-way sync, Freshdesk, Salesforce, HubSpot deals and timeline | Checks against real sandbox accounts (only mocks so far) | F (accounts), E | U9 sandbox accounts |
| **G6 Creative tools** | Image editor, brand kit, video trim and cover, AI images | Live AI image key | F | AI provider key |
| **G7 Paid boosting** | Meta boost, LinkedIn boost, results view, spend approvals | Live runs on test ad accounts | E | Meta `ads_management`, LinkedIn Advertising API |
| **G8 Mobile** | React Native upgrade, push code, previews, offline drafts, translations (es/pt/fr/hi), Maestro flows and a CI workflow | Firebase project; signed Android release (upload key); TestFlight and Play internal testing; check on real phones; first GitHub run of the Maestro workflow | F + E | U8 Firebase, Apple and Google accounts |
| **G9 Influencers** | v1 creator CRM, tracked links, results; v2 discovery (Modash) | Live Modash key and a real search | V, E | Modash key |
| **G10 Reviews** | Google, Facebook, Trustpilot, Yelp (paid add-on), AI replies, alerts, PDF report | Trustpilot partner approval; live Facebook recommendations check | F, E | Trustpilot approval, G1 |
| **G11 Localization** | 12 languages; es/pt/fr/hi complete on web and mobile; web hard-coded strings 1,590 → 34; agency import tool | Agency translations for the 7 regional languages plus native review; second web pass for English left in tab names, dropdown options and sentences built around values; legal pages after legal review | V, E | Translation agency |
| **G12 Reliability** | Monitoring and alerts, status page, per-plan rate limits, in-app help and docs site, k6 load tests written | Run the load tests on staging and fix what breaks; backup restore drill timed and written up | E | Staging (U2) |
| **G13 Add-on billing** | Listening Plus, Creator discovery and Yelp reviews on Stripe and Razorpay, entitlements, Billing page | One purchase in Stripe and Razorpay test mode (prices confirmed 2026-12-04) | F, E | Decision 4 |
| **Enterprise support (Phase 3)** | Support tiers, SLA clocks, breach alerts, monthly SLA report in ops | Legal review and publishing of the Enterprise SLA draft | F | Lawyer |

### Not tied to one gap

| Item | Owner |
|---|---|
| Commit the work, open the pull request into `main`, get CI green on GitHub (U1) | E + F |
| Branch protection on `main` (needs GitHub Pro or Team) | F |
| Legal: company details in `NEXT_PUBLIC_LEGAL_*`, lawyer review of privacy, terms and deletion pages (U3) | F |
| Vendor contracts signed (Webz.io/NewsAPI.ai, Modash, translation agency, SOC 2 platform, pen-test firm) | F |
| X app bearer token saved in admin → Vendors → X → Keys (for usage pulls) | F |
| `ALERT_SLACK_WEBHOOK_URL` set on API and ops-api (budget and SLA alerts) | F |

---

## 2. Phase-wise plan

Weeks count from the day the pull request is opened. Phases overlap where nothing depends on the earlier one.

### Phase A: Ship what's built (week 1)

**Goal:** the code is on `main`, CI is green, staging runs.

**Progress (2026-12-04):** A1 done (PR #2 merged). A6 done: all defaults kept. A3–A4 (staging) are postponed and A5 uses dummy legal details for now (both decided 2026-11-29). Step-by-step setup for A2–A6, the staging blueprint (now with payments, network apps, push, AI and alert settings) and a staging smoke check (`scripts/staging/check-staging.mjs`) are in [phase-a-checklist.md](phase-a-checklist.md).

| # | Task | Owner |
|---|---|---|
| A1 | Commit, open the PR from `feat/platform-expansion`, fix anything CI finds on GitHub (including the first Maestro run), merge | E |
| A2 | Turn on branch protection for `main` | F |
| A3 | Create staging from `render.staging.yaml`; fill in the staff-auth env group; create staff accounts with 2FA | F + E |
| A4 | Set `ALERT_SLACK_WEBHOOK_URL`, the X bearer token, and test keys (Stripe test mode, Razorpay test) on staging | F |
| A5 | Fill in `NEXT_PUBLIC_LEGAL_*` and send privacy, terms and deletion pages to a lawyer | F |
| A6 | Make leadership decisions 1–4 (✅ 2026-12-04: all defaults kept) | F |

**Exit:** `main` has everything, CI green, staging live with alerts working, decisions recorded.

### Phase B: Start the long waits (weeks 1–2, in parallel with A)

**Goal:** everything with a multi-week lead time is submitted.

**Progress (2026-11-29):** nothing submitted yet. B1–B2 (network reviews) are blocked until A5's real legal details are on production; B3–B8 are ready to do. The network review kit is updated for everything built since Phase 0, and each task's packet is in [phase-b-checklist.md](phase-b-checklist.md).

| # | Task | Owner |
|---|---|---|
| B1 | Meta Business verification, then App Review with the [review kit](../compliance/network-review-kit.md) | F |
| B2 | TikTok audit, LinkedIn Community Management and Advertising API applications, YouTube quota audit | F |
| B3 | Buy the X paid tier (within the decision-3 budget) | F |
| B4 | Apply to the Trustpilot partner program | F |
| B5 | Sign the SOC 2 platform and book the pen-test firm (test in weeks 4–5) | F |
| B6 | Sign the listening, Modash and translation contracts; send the translation agency the English files | F |
| B7 | Create the Firebase project, Apple and Google developer accounts, Android upload key | F |
| B8 | Register Freshdesk, HubSpot, Zendesk and Salesforce sandbox accounts | F |

**Exit:** every review and application submitted; every vendor signed or with a signing date.

### Phase C: Prove it on staging (weeks 2–4)

**Goal:** the product is tested against real services, not mocks.

**Progress (2026-11-29):**

| # | Status |
|---|---|
| C1 Load tests | ⛔ Blocked: needs staging (postponed) and k6 installed |
| C2 Restore drill | 🟡 Script built (`scripts/dr/restore-drill.mjs`) and passing on development data (110 collections, 12 s); the real drill on an Atlas snapshot waits for staging |
| C3 CRM sandbox checks | ⛔ Blocked: needs the B8 sandbox accounts |
| C4 Live vendor checks | ⛔ Blocked: needs vendor keys (B6) and X billing (B3) |
| C5 Add-on purchase in test mode | ⛔ Blocked: needs Stripe and Razorpay test keys (A4) |
| C6 Push on real phones, store builds | ⛔ Blocked: needs Firebase, Apple and Play accounts and the upload key (B7) |
| C7 Second web translation pass | ✅ Done: labels in data, dropdowns, tabs, badges, empty states and short labels next to values translated (es, pt, fr, hi); legal pages wait for review |

| # | Task | Owner | Needs |
|---|---|---|---|
| C1 | Run the k6 load tests (2,000 posts an hour, 50 inbox webhooks a second); fix what breaks; record results | E | Staging |
| C2 | Backup restore drill; time it; write it into `docs/disaster-recovery.md` | E | Staging |
| C3 | CRM checks against the sandbox accounts (Zendesk, Freshdesk, HubSpot, Salesforce) | E | B8 |
| C4 | Live vendor checks as keys arrive: Webz.io or NewsAPI.ai, Modash, X usage pull, AI images; tune listening spike thresholds | E | B6, keys |
| C5 | Add-on purchase in Stripe test mode and Razorpay test mode | E | A4, A6 |
| C6 | Push notifications on real iOS and Android phones; signed Android build to Play internal testing; iOS to TestFlight | E | B7 |
| C7 | Second web translation pass: tab names, dropdown options and sentences built around values onto keys (es/pt/fr/hi) | E | — |

**Exit:** load and restore targets met and written up; every integration with a key has passed a live check; apps in TestFlight and Play internal testing.

### Phase D: Security and compliance (weeks 3–8)

**Goal:** able to pass an enterprise security review.

| # | Task | Owner | Needs |
|---|---|---|---|
| D1 | Connect the compliance platform to AWS, GitHub, Render, Google Workspace, MongoDB Atlas; fix failing controls | F + E | B5 |
| D2 | Write and approve policies (security, access control, incident response, continuity, vendor management, data retention) | F | D1 |
| D3 | Incident runbook (severity levels, on-call, status page owner, customer messages) plus one practice run; set SLOs | F + E | — |
| D4 | Pen test on staging (seed with `seed-pentest.ts`); fix every high and critical finding; retest | V + E | A3, B5 |
| D5 | Enterprise SLA document (99.9% uptime, response targets matching the ops support tiers, service credits), published with the status page | F | — |
| D6 | SOC 2 Type I report; Type II observation starts | V | D1–D4 |

**Progress (2026-11-29):** D2, D3 and D5 drafted, waiting for approval. Seven policy drafts (information security, access control, change management, incident response, business continuity, vendor management, data retention) are in [docs/compliance/policies/](../compliance/policies/README.md), written against what the system does today with gaps marked ⬜. D3: [incident runbook](../runbooks/incident-response.md) (severity, on-call, status page owner, message templates, breach steps, review template, first tabletop scenario) and [SLOs](../compliance/slos.md); the tabletop run itself is still to do. D5: [Enterprise SLA draft](../compliance/enterprise-sla.md) (99.9%, credits 10/25/50%, support targets from `support-sla.ts`) needs legal review before publishing. D1 (needs B5), D4 (needs A3 staging) and D6 (needs D1–D4) are blocked.

**Exit:** Type I report in hand, pen test retest clean, SLA document published. Type II report follows around weeks 30–34.

### Phase E: Switch on as approvals land (weeks 3–12, as each one arrives)

**Goal:** each feature waiting on a network goes live as soon as its approval does.

| When this arrives | Do this | Owner |
|---|---|---|
| Meta App Review | Turn on Facebook and Instagram publishing at scale, inbox messaging, chatbot buttons on a real Page, Instagram hashtag search, Facebook reviews, Meta boost on a test ad account | E |
| LinkedIn approvals | Set `LINKEDIN_ORGANIZATION_ACCESS`; test Page publishing and LinkedIn boost | E |
| TikTok audit | Public TikTok posting | E |
| YouTube quota | Raise publishing limits | E |
| Trustpilot approval | Partner credentials into admin → Vendors → Trustpilot; connect and reply on a real business | E |
| Translation agency delivery | `pnpm --filter @voxera/web i18n:import <files>`; native review in the app; fix layout breaks from longer text (web and mobile) | E + V |

**Exit:** every row of the gap plan's parity checklist reads ✓, except the SOC 2 Type II report.

### Phase F: Launch readiness (week ~8 onward)

| # | Task | Owner |
|---|---|---|
| F1 | Public launch of the apps (App Store, Play Store) | F + E |
| F2 | Sales material reflects what's live (Yelp is view-only, add-on prices final) | F |
| F3 | SOC 2 Type II observation running; auditor's "in progress" letter for enterprise deals | F |

---

## 3. Timeline at a glance

| Weeks | Engineering | Founder / outside |
|---|---|---|
| 1 | Commit, PR, CI green, merge; staging up | Branch protection, legal review sent, decisions 1–4 |
| 1–2 | Staging config, alerts | All network reviews submitted; vendors signed; Firebase and store accounts |
| 2–4 | Load tests, restore drill, sandbox and live vendor checks, mobile builds, web translation pass | Pen test booked, compliance platform connected |
| 3–8 | Pen test fixes, compliance fixes | Policies, runbook, SLA document, SOC 2 Type I |
| 3–12 | Switch features on as approvals and translations arrive | Chase reviews |
| 8+ | Store launch | Type II observation |

## 4. Risks

| Risk | Effect | What we do |
|---|---|---|
| Meta or LinkedIn reject a review | Facebook/Instagram messaging, hashtags, boosting and Facebook reviews stay off | Resubmit with the review kit; features stay behind their flags, so launch isn't blocked |
| Staging is delayed | Load tests, restore drill and pen test slip, so SOC 2 slips | Staging is task A3, in week 1 |
| Pen test finds serious issues | Type I report waits | Budget about 2 engineer-weeks for fixes in weeks 5–6 |
| Vendor formats differ from the recorded examples | Live checks fail at first | Each adapter is small and covered by tests; fix during Phase C |
| Translation agency is late | Regional languages show English for most new text | English fallback works; the import tool is ready the day files arrive |
