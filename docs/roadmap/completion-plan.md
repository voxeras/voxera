# Completion Plan: closing every remaining gap

**Date:** 2026-11-28 · **Follows:** [competitive-gap-plan.md](competitive-gap-plan.md) · **Branch state:** Phases 0–2 merged on `feat/platform-expansion` (commit `05c2cc1`)

This plan covers everything the gap check found still open after Phase 2, in four tracks:

- **Track 0: Unblockers.** Things only the founder or a company account can do. Most of the other tracks wait on them, so they start this week.
- **Track E: Engineering.** Work we can build now. It's grouped into three 4-week sprints.
- **Track V: Vendors and contracts.** Work that needs a signed provider before engineering can finish.
- **Track C: Compliance and enterprise.** SOC 2, the pen test, policies and support SLAs.

Same team as the gap plan: 4 full-stack engineers, 1 mobile engineer, 1 designer and 1 PM or founder. Effort is in engineer-weeks (ew).

---

## Track 0: Unblockers (start now, owner: founder or PM)

| # | Action | Unblocks | Target |
|---|---|---|---|
| U1 | Open the PR from `feat/platform-expansion` into `main` and merge it after CI and review | Everything; staging deploys from `main` | Week 1 |
| U2 | Create staging from `render.staging.yaml`, fill in the `voxera-staff-auth` env group, and create staff accounts with 2FA | Load tests, restore drill, network reviewer demos | Week 1 |
| U3 | Set `NEXT_PUBLIC_LEGAL_*` (company name, address, contact, DPO email) and have the Privacy, Terms and Data deletion pages checked by a lawyer | Meta and TikTok reviews (G1) | Week 1 |
| U4 | Start Meta Business verification, then submit App Review with the kit in `docs/compliance/network-review-kit.md` | Facebook reviews, Instagram hashtags, Meta boost and DMs in production | Submit week 2 (review takes 2–6 weeks) |
| U5 | Submit the TikTok Content Posting audit, the LinkedIn Community Management API and **LinkedIn Advertising API** applications, and the YouTube quota audit | Public TikTok posts, LinkedIn pages and boosting, YouTube at scale | Week 2 |
| U6 | Buy the X paid API tier (decision 3) | X publishing and listening at scale | Week 2 |
| U7 | Make leadership decisions 1–4 (team, budget, X tier, add-on pricing) | Vendor contracts (Track V), add-on billing (E8) | **End of week 2** |
| U8 | Create a Firebase project and add the iOS APNs key and the Android app; set `FIREBASE_SERVICE_ACCOUNT_JSON` | Push notifications that reach real phones | Week 2 |
| U9 | Register free developer accounts: Freshdesk, HubSpot (app with `crm.objects.deals` and timeline scopes), Zendesk (OAuth client), Trustpilot Business API | E1 and E4 testing against real APIs, not just mocks | Week 1 |

---

## Track E: Engineering

### Sprint A (weeks 1–4): no outside dependency

| # | Gap | Work | Definition of done | Effort |
|---|---|---|---|---|
| E1 | G5 | **Freshdesk connector:** API-key client, create a ticket from a conversation, status shown on the conversation (same shape as `zendesk.client.ts`). **Zendesk two-way sync:** a Zendesk trigger and webhook to `/api/v1/crm/zendesk/webhook` (signature-checked) that updates ticket status and adds notes to the conversation; closing the conversation solves the ticket. **HubSpot:** create or link a deal from a conversation, and log inbox replies on the contact's timeline. | Integration tests pass with mocks, then a manual pass against each sandbox account from U9 | 4 |
| E2 | G7 | **Ads results view:** spend, impressions, clicks, CPC and results per boosted post, with Meta Insights synced by the worker every 6 hours, and a total against the approval threshold. | The Ads page shows live numbers for a Meta test ad account | 1 |
| E3 | G6 | **Video trim and cover frame** in Compose. Trim in the browser (start and end handles on a `<video>` timeline), with the actual cut done by `ffmpeg` in a worker job so large files don't run in the browser. Choose the cover frame from a scrubber, uploaded as a thumbnail and sent where networks accept one (YouTube, Instagram Reels `cover_url`, TikTok `video_cover_timestamp_ms`). | A 2-minute MP4 trims to 30 seconds and publishes with the chosen cover on YouTube, Instagram and TikTok in sandbox | 2.5 |
| E4 | G10 | **Trustpilot** source: Business API pull and reply, on the existing `review-sources.ts`. **Yelp:** Yelp's Fusion API only returns 3 review excerpts and doesn't allow replies, so we show the excerpts with a link out and a clear "view only" label; we don't promise reply support. **PDF review report:** rating trend, volume per source, response rate and time, and lowest-rated themes, built through the existing reports PDF pipeline. | Trustpilot reviews sync and replies post in sandbox; a PDF downloads from /reviews | 2 |
| E5a | G8 | **Android build and QA:** release signing, the Firebase `google-services.json`, notification channels, deep-link intent filters for `voxera://`, and a QA pass on a Pixel emulator and one real low-end device. | A signed `.aab` uploaded to Play internal testing; the Maestro login and approve flows pass on Android | 2 |
| E6a | G11 | **String extraction, first half:** move about 850 of the 1,700 hard-coded strings onto i18n keys, highest-traffic screens first (Compose, Inbox, Calendar, Analytics, Settings). `scripts/i18n-report.mjs` runs in CI and fails if the untranslated count goes up. | The report count drops by about half; the CI check passes | 2 |
| E9 | G12 | **In-app help:** a "?" panel showing context-aware articles for each page, plus a docs site (Markdown in `docs/help/`, built as a static site at `/help`). **Per-plan rate-limit budgets:** `distributed-rate-limiter` already counts per organization, so read the budget from `PLAN_FEATURES` (Free, Pro, Business, Enterprise) instead of one global number. | A help article opens from Compose; a Free org gets a 429 at its lower limit in a test | 2 |
| E12 | G12 | **Staging proof:** run the k6 load tests in `infrastructure/load-tests` against staging (publishing scheduler 2,000 posts per hour, inbox ingest 50 webhooks per second), fix what breaks, and record the results. **Backup restore drill:** restore a Mongo snapshot into a scratch cluster, time it, and write the results into `docs/disaster-recovery.md`. | p95 targets met and written up; a restore completes inside the RTO in the DR doc | 2 |

**Sprint A total: 17.5 ew**

#### Sprint A status (2026-11-28)

| # | Status | Notes |
|---|---|---|
| E1 | Built, tested with mocks | Freshdesk tickets; Zendesk two-way sync (signed webhook and trigger, created from Integrations); HubSpot deals and timeline notes; resolving a conversation solves linked Zendesk and Freshdesk tickets. Needs a pass against the U9 sandbox accounts. Freshdesk has no outbound sync (its webhooks can't be created by API), so its status is read live. |
| E2 | Done | Results stored on each campaign, refreshed by the worker every 6 hours; Spend and results panel on Ads. |
| E3 | Done, verified end to end locally | Trim runs in the worker with the bundled ffmpeg (`ffmpeg-static`, or `FFMPEG_PATH`) through signed S3 URLs. Cover goes to Instagram Reels (`thumb_offset`), TikTok (`video_cover_timestamp_ms`) and YouTube (thumbnail, verified channels only). Limits: 1 GB source, 15-minute output, 5 trims at a time per organization. |
| E4 | Built, tested with mocks | Trustpilot needs `TRUSTPILOT_API_KEY/SECRET` (business-user OAuth for replies). Yelp needs `YELP_API_KEY`; view-only, 3 excerpts, purged after 24 hours. PDF review report on /reviews. |
| E5a | See below | Debug build and emulator check. Release `.aab` needs the upload key and `google-services.json` (U8). |
| E6a | Partial: 121 of ~850 | Compose, Reviews, CRM panel, Ads results, video editor and help panel moved onto keys with es/pt/fr/hi. The CI ratchet (`tests/i18n-ratchet.test.ts`, `scripts/i18n-baseline.json`) blocks new hard-coded strings. Remaining strings carry into Sprint B. |
| E9 | Done | In-app help panel (? in the top bar, articles for the current page) and public /help site. Help content lives in `apps/web/lib/help/articles.ts` rather than Markdown. Per-plan budgets: 300 / 1,200 / 3,000 / 6,000 requests a minute per organization. |
| E12 | Blocked on U2 | Needs staging for the k6 load tests and the restore drill. |

### Sprint B (weeks 5–8): needs Track 0 approvals arriving

| # | Gap | Work | Definition of done | Effort |
|---|---|---|---|---|
| E7 | G4 | **Multi-step chatbot flows:** a visual flow builder (message, question with buttons, branch on answer or intent, collect a field, look up the CRM contact, hand off to a person, end). Each conversation's flow state is stored on the conversation. Every flow has a timeout handoff and the "automated" label. It runs from `onIncomingMessage` before the single-step rules. Messenger and Instagram quick replies are used where the network supports them, with numbered text options elsewhere. | A 4-step lead-qualification flow runs end to end on a test Facebook page and hands off to a person | 5 |
| E10 | G7 | **LinkedIn Sponsored Content boost:** once the Advertising API is approved (U5), use the same `boostPublication` path as Meta: create a campaign group, campaign and creative from the post's URN, with budget, duration and targeting (location, seniority, industry). It goes through the same approval threshold, and results appear in the E2 view. | A post is boosted on a LinkedIn test ad account and shows spend | 2 |
| E5b | G8 | **Rich per-network previews** in mobile Compose (feed card per network, text cut where each network truncates, aspect ratio warnings). **Offline drafts:** save drafts to local storage, queue them while offline, sync and resolve conflicts (last edit wins, keep the other copy) when back online. | A draft written in airplane mode syncs on reconnect; previews match the web ones for 6 networks | 3 |
| E6b | G11 | **String extraction, second half,** plus **locale-aware formatting:** one `formatDate` / `formatNumber` / `formatCurrency` helper over `Intl` for the user's locale, replacing direct `toLocaleString` and `date-fns` format strings. | The report shows no hard-coded strings in `app/` and `features/`; Hindi shows ₹ and lakh grouping | 2 |
| E8 | G13 | **Add-on billing** (only if decision 4 picks add-ons): add-on line items in Stripe and Razorpay, entitlements that combine plan and add-ons (extend `PLAN_FEATURES` and `useHasFeature`), add-on pages in Billing, and proration. | Buying the Listening add-on in Stripe test mode unlocks Listening for that org | 2 |

**Sprint B total: 14 ew (12 without E8)**

#### Sprint B status (2026-11-28)

| # | Status | Notes |
|---|---|---|
| E7 | Done | Flow builder on Inbox → Automation (message, question, collect, intent branch, contact lookup, hand-off, end), with a lead template and a simulator that sends nothing. Runs before the single-step rules on DMs only; a teammate's reply stops the bot; customers who go quiet are handed over by the reply-time check; the hand-off adds an internal note with everything collected. Options are numbered text on every network (Messenger/Instagram quick-reply buttons are a later improvement). |
| E10 | Built, tested with mocks | Boost from History for LinkedIn Company Page posts: campaign group, campaign in the ad account's currency, location (12 countries) and seniority targeting, end date, spend approval; results from ad analytics. Needs LinkedIn Advertising API approval (U5) before it works for customers. |
| E5b | Built, unit-tested | Per-network previews (length, "…more" fold, media checks) and offline drafts in mobile Compose: drafts saved on the phone when offline and sent on reconnect; refused drafts kept with the reason; the post being written is autosaved. Not yet checked on a device. |
| E6b | Partial | Locale formatting done (`lib/i18n/format.ts`, 92 call sites; Indian languages get lakh grouping). Strings: 1,779 → 1,590 so far (Inbox automation, Ads, Integrations added this sprint). The CI ceiling is lowered to 1,590. |
| E8 | Built, checked against a fake Stripe | Add-ons: Listening Plus, Creator discovery and Yelp reviews, sold on top of a paid plan from Settings → Billing → Add-ons. Stripe adds a prorated line item to the plan's subscription; Razorpay takes a one-time payment for the rest of the period. Entitlements and vendor allowances include active add-ons. Prices matched to competitors on 2026-11-29: $199 / $149 / $29 (see pricing-benchmark.md). Not yet run in Stripe test mode. |

### Sprint C (weeks 9–12): vendor-dependent finish and enterprise

| # | Gap | Work | Definition of done | Effort |
|---|---|---|---|---|
| E11 | G9 | **Influencer discovery v2:** search creators by network, niche, follower range, engagement rate, location and audience country through the chosen provider (V2); see audience quality and fake-follower score; add a creator straight into the v1 CRM. Credits are metered per search. | Search returns real creators from the provider; "Add to list" creates an influencer | 3 |
| E13 | G8 | **Push delivery live and Maestro in CI:** confirm Firebase sends approvals, mentions and failed-post alerts to iOS and Android; run the Maestro flows on every mobile PR (macOS runner for iOS, emulator for Android). | A real approval push reaches both platforms; the Maestro job is green in CI | 1.5 |
| E14 | Phase 3 | **Enterprise support process in the ops panel:** support tiers per plan (response targets), priority routing of tickets by plan, an SLA timer and breach alert on ops tickets (reuse the inbox SLA logic), and a monthly SLA report per enterprise customer. | An Enterprise ticket shows its SLA clock in ops-web and alerts on breach | 1.5 |
| E15 | G11 | **Load the vendor translations** (V3) for the 7 regional languages, a native-speaker review pass in the app, and fix layout breaks from longer strings. | All 12 languages pass the i18n report and a visual check of 10 key screens | 1 |
| E16 | G3 | **Listening partner switch-on:** connect to the real partner API (V1), map its fields onto the existing blogs, forums and news kinds, and tune the spike thresholds on real volume. | News and blog mentions appear for a test brand with spike alerts | 1 |

**Sprint C total: 8 ew**

#### Sprint C and leftovers status (2026-11-29)

| # | Status | Notes |
|---|---|---|
| E11 | Built, checked against a fake Modash | Influencers → Discover; see vendor plan Phase 4. Needs the live Modash key. |
| E13 | CI half built | `.github/workflows/mobile-e2e.yml` runs the Maestro flows (sign in, compose, approve) on an Android emulator and an iOS simulator on every mobile PR, against a throwaway API seeded by `apps/api/src/scripts/seed-e2e.ts`. Not run on GitHub yet. Push to real phones still waits for Firebase (U8). |
| E14 | Done | Support tiers per plan (Premium for Enterprise: urgent 1h first reply / 8h resolution; Priority, Standard, Community), due times set when a ticket opens, "most urgent first" queue and SLA clocks in ops-web, "I replied to the customer" stops the first-reply clock, breach check every minute with one Slack alert per breach (`ALERT_SLACK_WEBHOOK_URL`), monthly SLA report per customer with CSV. Older open tickets got their SLA from their plan on first start. |
| E6a/E6b | Done | Hard-coded web strings 1,590 → 34 (the 34 are example URLs, slugs and code the heuristic catches; ratchet lowered to 34). 1,236 new keys, all translated to es, pt, fr and hi. Privacy and Terms stay English until legal review. Text inside JavaScript arrays (tab names, dropdown options) and sentences built around `{values}` are not counted by the report and are mostly still English. |
| E7 follow-up | Done | Messenger and Instagram chatbot questions send tappable quick-reply buttons (labels up to 20 characters, else number buttons); the flow simulator can preview them. |
| Upgrades | Done | Next 15.5.29 with React 19, and zod 4.6.7. The dependency audit now has 0 high or critical advisories and an empty exception list. |

**Engineering total: about 40 ew**, plus 25% buffer, **about 50 ew**. With 4 full-stack engineers and 1 mobile engineer that is about **12 calendar weeks**. Mobile (E5a, E5b, E13) runs in parallel on the mobile engineer.

---

## Track V: Vendors and contracts (owner: founder, after decision 2)

Recommendations, costs, vendor questions and the contract checklist are in [vendor-evaluation.md](vendor-evaluation.md); how each vendor gets built in is in [vendor-implementation-plan.md](vendor-implementation-plan.md). Research there changed three things: X is now pay-per-use (decision 3 becomes a spend budget, plus a new metering item), Yelp's API is paid (keep it off until sold as an add-on), and Reddit's commercial API is not a cheap start.

| # | Vendor | Used by | Pick from | Lead time |
|---|---|---|---|---|
| V1 | Listening data partner (news, blogs, forums) | E16, G3 | Data365, Brandwatch API, Meltwater API, NewsAPI plus Reddit API for a cheap start | 2–4 weeks to contract |
| V2 | Influencer data provider | E11, G9 v2 | Modash, HypeAuditor, Phyllo | 2–3 weeks |
| V3 | Translation vendor with native reviewers | E15, G11 | A vendor covering Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada | Strings out by week 6, back by week 10 |
| V4 | SOC 2 compliance platform and auditor | C1 | Vanta or Drata, plus their partner auditor | 1–2 weeks to sign |
| V5 | Penetration test firm | C2 | A CREST-accredited firm | Book by week 4 for a week 8–9 test |

---

## Track C: Compliance and enterprise (owner: founder plus 1 engineer part-time)

| # | Work | When |
|---|---|---|
| C1 | Connect Vanta or Drata to AWS, GitHub, Render, Google Workspace and MongoDB Atlas; fix the failing controls (access reviews, MFA everywhere, device management, vendor list) | Weeks 2–6 |
| C2 | Write and approve policies: information security, access control, incident response, business continuity, vendor management, data retention (start from `docs/data-retention.md`) | Weeks 3–6 |
| C3 | **Incident runbook:** severity levels, on-call rota, who updates the `/status` page, customer comms templates, post-incident review template; one tabletop exercise | Week 5 |
| C4 | Pen test (V5) on staging: web, API, admin and ops consoles, and mobile; fix every high and critical finding before the retest | Weeks 8–10 |
| C5 | SOC 2 **Type I** report, then the Type II observation window starts | Type I around week 10; Type II report around week 32–36 |
| C6 | Enterprise SLA document: 99.9% uptime, support response targets per tier, service credits; publish it with the status page | Week 10, together with E14 |

---

## Timeline at a glance

| Weeks | Engineering | Outside the code |
|---|---|---|
| 1–2 | Sprint A starts | U1–U9; decisions 1–4; vendor shortlists |
| 3–4 | Sprint A finishes (CRM, video, reviews, Android, help, load tests) | Network reviews in progress; SOC 2 platform connected; pen test booked |
| 5–8 | Sprint B (chatbot flows, LinkedIn boost, offline drafts, i18n, add-ons) | Policies, incident runbook, vendor contracts signed, translation strings sent |
| 9–12 | Sprint C (discovery, push live, enterprise support, translations, listening partner) | Pen test and fixes, SOC 2 Type I, SLA document |
| 13+ | Bug fixing and the buffer | SOC 2 Type II observation |

## Exit test

Every row of the parity checklist in the gap plan reads ✓, except the SOC 2 Type II report, which is covered by the Type I report and an auditor's letter until about week 32–36.

## Risks

| Risk | Effect | What we do |
|---|---|---|
| Meta or LinkedIn reject the review | Facebook reviews, Instagram hashtags, Meta and LinkedIn boosting stay off | Resubmit using the review kit; those features stay behind their flags, so launch isn't blocked |
| Leadership decisions slip past week 2 | Track V slips, then E11, E15 and E16 slip one for one | Sprint A and B have no vendor dependency, so engineering keeps moving |
| Yelp API limits | No full Yelp reviews or replies | Show view-only excerpts and be clear about it in sales material |
| Video processing cost | ffmpeg jobs are CPU-heavy | Run them on a separate worker queue with a size and duration cap per plan |
