# Competitive Gap Plan

**Date:** 2026-11-26 · **Goal:** close every gap against Hootsuite, Sprout Social, Buffer, Later, Agorapulse, SocialPilot and Sendible, without losing our edge: per-organization pricing, India-first, 14 networks, agency white-label, enterprise controls.

**Assumed team:** 4 full-stack engineers, 1 mobile engineer, 1 designer, 1 PM or founder. Estimates are in engineer-weeks (ew). Calendar time assumes parallel work.

---

## Gaps and how we close each one

| # | Gap | Why it matters | What we build or do | Owner | Effort | Depends on |
|---|---|---|---|---|---|---|
| G1 | **Network approvals** (Meta, TikTok, LinkedIn, X) | Customers can't connect at scale without them. **Launch blocker.** | Submit Meta App Review (pages_manage_posts, instagram_content_publish, pages_messaging, ads_management), TikTok Content Posting audit, LinkedIn Community Management API, X paid tier. Engineering adds a data-deletion callback, privacy policy and terms pages, and reviewer screencasts and test users. | Founder + 1 eng | 2 ew eng; 4–12 weeks waiting on reviews | Public privacy policy, production domain |
| G2 | **Trust and compliance** (SOC 2, security posture) | Enterprise and mid-market deals stall without it | Compliance platform (Vanta/Drata), policies, access reviews, pen test, public status page, incident runbook, SLOs. Fix the hardcoded SSO encryption-key fallback (`enterprise-sso.service.ts:23`); fail at startup instead. Until the Type II report exists, enterprise deals get the Type I report plus an auditor's letter saying Type II is in progress. | Founder + 1 eng (part-time) | 3 ew eng + vendor | Budget for the vendor and audit |
| G3 | **Listening data** (news, blogs, forums, Instagram hashtags) | The core reason teams buy Hootsuite or Sprout's premium tiers | Data-partner integration behind the existing `DATA_PARTNER_URL` setting (news, blogs, forums). Add Instagram hashtag search through the Graph API (needs G1). AI sentiment and topic clustering, spike alerts and a weekly digest. | 1 eng | 5 ew | Partner contract; G1 for Instagram |
| G4 | **Inbox automation** (chatbots, auto-replies, routing) | Brands with heavy message volume expect it; Hootsuite has it | Rules engine on the existing automations: keyword or intent triggers, business-hours away messages, auto-assign or round-robin routing, SLA timers and breach alerts. AI FAQ answers drawn from a knowledge base, always with human handoff, labelled as automated, and never promising refunds (same guardrails as reply suggestions). | 1 eng | 5 ew | G1 (messaging permissions) |
| G5 | **CRM and helpdesk integrations** | Required in mid-market and enterprise RFPs | Salesforce (contact or lead from a conversation, activity logging), Zendesk and Freshdesk (create a ticket from a conversation, two-way status sync), deeper HubSpot (deals, timeline). OAuth per integration, on the existing Integrations Hub. | 1 eng | 6 ew | Partner developer accounts |
| G6 | **Creative tools** (image/video editor, AI images) | Users leave for Canva or another tool; Later and Buffer keep them in the product | Image editor in Compose: crop to each network's ratio, text overlay, filters, brand kit (logo, colors, fonts; reuses white-label). Basic video trim and cover frame. AI image generation through the existing AI provider registry, metered as AI credits. | 1 eng + designer | 6 ew | Editor library licence decision |
| G7 | **Paid boosting from Compose** | Hootsuite and Sprout merge organic and paid | "Boost this post" for Meta (Marketing API: budget, audience, duration), then LinkedIn Sponsored Content. Spend and results in Ads, with approval rules for spend over a set amount. | 1 eng | 4 ew | G1 (ads_management) |
| G8 | **Mobile parity** | Approvals and replies happen on phones; push is expected | React Native upgrade (0.74 → current) on its own branch **first**, so native push and the Android build are done once. Then Firebase push notifications (approvals, mentions, failed posts) with actionable approve/reject from the notification. Android build and QA. Rich per-network previews in Compose. Offline drafts. Mobile tests (Maestro). | Mobile eng | 8 ew | Firebase project, Android SDK, Apple and Google developer accounts |
| G9 | **Influencer management** | Sprout (Tagger) and Later sell it as an add-on | v1: influencer lists and a lightweight CRM, campaign briefs, tracked links and promo codes per creator, and results (clicks, conversions via GA4). v2: discovery through a data provider (Modash/HypeAuditor-style API). | 1 eng | 4 ew (v1) + 3 ew (v2) | Provider contract for v2 |
| G10 | **Review management** | Local businesses buy tools for this | Pull reviews from Google Business (done), Facebook recommendations, and Trustpilot or Yelp where APIs allow. AI reply drafts, a low-rating alert into the inbox, and a review report. | 1 eng | 3 ew | G1 for Facebook |
| G11 | **Full localization** | Credibility in Indian regional markets | Professional translation with native review for the 7 regional languages (sign-in, onboarding, studios). Move the remaining ~190 untranslated web screens onto i18n keys. Locale-aware dates and numbers. | 1 eng + vendor | 4 ew + vendor | Translation vendor |
| G13 | **Add-on billing** | Needed only if leadership prices listening, influencers or boosting as add-ons (decision 4). Billing can't sell add-ons today. | Add-on line items in Stripe and Razorpay subscriptions, entitlements that combine plan and add-ons (extend `PLAN_FEATURES` and `useHasFeature`), add-on pages in Billing, and proration. | 1 eng | 2 ew | Decision 4 |
| G12 | **Reliability at scale** (an unproven track record) | Buyers compare uptime and support | Load tests (publishing scheduler, inbox ingest), queue dashboards and alerts, backup restore drills, per-tenant rate limits, a 99.9% uptime target, and customer support tooling (in-app help, docs site). | 1 eng | 4 ew | Staging environment |

**Subtotal:** about 65 engineer-weeks (63, plus 2 for G13 if add-ons are chosen).
**Buffer:** +25% for bug fixing, support, review rework and unplanned work (about 16 ew).
**Planning total:** about **80 engineer-weeks**, plus vendor and review time.

---

## Phases

### Phase 0: Foundations (weeks 1–2)
- Open the PR and get CI green on GitHub.
- Create a staging environment with test Stripe, Razorpay, SAML and GA4 credentials.
- **Submit network reviews now (G1)**, since they're the longest lead time.
- Kick off SOC 2 with a compliance vendor (G2) and fix the SSO key fallback.
- Create the Firebase project and the Apple and Google developer accounts (G8).
- Send requests for quotes for the listening data partner (G3), influencer data (G9), and translation (G11).
- Fix the SSO key fallback (G2), and build the network-review prerequisites (G1): the data-deletion callback and the public privacy and terms pages. None of these exist today.
- **Decide** by the end of week 2: image-editor library (licensed or open source, G6), translation vendor (G11), and leadership decisions 1–4.
- Write the parity checklist (see "Parity checklist" below).

**Exit:** CI green, staging live, all network reviews submitted, vendors chosen for the editor and translation, others shortlisted, parity checklist agreed.

**Progress (26 Nov 2026), engineering done:**
- Removed the hardcoded-key fallbacks: SSO now uses the central key service, and the worker refuses to start in production without real keys or internal secret.
- Meta data-deletion and deauthorize callbacks, verified against `signed_request`; the adapter now records who connected each account.
- Public `/privacy`, `/terms` and `/data-deletion` pages.
- Settings → Privacy and data page: data export, account deletion with cancel, and organization deletion.
- Account and organization deletions now actually run: an hourly job anonymizes accounts after the 30-day grace period and purges deleted organizations, including media, after 30 days. Billing records are kept.
- The full CI pipeline (typecheck, lint, tests, builds) passes locally.
- Render blueprints: admin and ops consoles added, plus `render.staging.yaml` deploying from the `staging` branch.
- [Network review kit](../compliance/network-review-kit.md).

**Found while preparing reviews (new work):**
- ✅ TikTok: compose controls TikTok requires, no hardcoded visibility (Phase 1).
- ✅ LinkedIn: company Page access behind `LINKEDIN_ORGANIZATION_ACCESS`, with real Page names (Phase 1). Turn it on after approval.

**Waiting on you:**
- Open the PR so GitHub CI runs.
- Create the Render staging project and `staging` branch.
- Set the `NEXT_PUBLIC_LEGAL_*` company details and have counsel review the legal text.
- Meta Business verification and app dashboard settings.
- Submit each network review.
- Start SOC 2 with a vendor.
- Create the Firebase project.
- Request vendor quotes.

### Phase 1: Launchable (weeks 3–8)
- G8 mobile: React Native upgrade first, then push notifications, Android build and previews.
- G5 CRM: Zendesk and Salesforce first (most requested in RFPs).
- G10 review management (mostly builds on existing Google Business code).
- G6 creative v1: image editor and brand kit.
- G12 reliability: load tests, alerts, status page.
- G13 add-on billing, if leadership chose add-ons.

**Exit:** apps in TestFlight and Play internal testing with push, two CRM integrations live, editor shipped, 99.9% uptime target tracked.

**Progress (27 Nov 2026), engineering done:**
- **TikTok:** Compose has the controls TikTok's Content Sharing Guidelines require (creator info, visibility picker with no default, interaction toggles, disclosure, consent line), with no hardcoded `SELF_ONLY`.
- **LinkedIn:** company Page scopes sit behind `LINKEDIN_ORGANIZATION_ACCESS`, so sign-in works before approval, and Pages show their real names and logos.
- **G10 Reviews:**
  - Google Business and Facebook reviews sync every 30 minutes into a `/reviews` page with stars, filters and a summary (average, distribution, recommend rate, reply rate, reply time).
  - Replies post to the network, with AI drafts.
  - Workspaces get an alert when a 1–2 star or "doesn't recommend" review arrives.
- **G6 Image editor and brand kit:**
  - In Compose and the Media library: crop to each network's shape, zoom and pan, rotate and flip, adjustments and presets, text with brand fonts and colors, and a logo watermark.
  - Saves a copy; the original is kept.
  - Brand kit (logo, colors, fonts) on every plan. Images load through the API, so no S3 CORS change is needed.
- **G5 Zendesk and Salesforce:**
  - Zendesk connects with an agent API token, checked before it's saved, and turns conversations into tickets showing their live status.
  - Salesforce connects by OAuth with token refresh, creates leads from conversations and logs them as activities.
- **G12 Reliability:**
  - The admin monitor grades six components every minute and sends Slack alerts when one changes state.
  - A public `/status` page shows 90-day uptime against the 99.9% target, with incidents posted from the admin console.
  - k6 load tests are in `infrastructure/load-tests`.
- **Fixes found along the way:**
  - 11 worker queues were invisible to the admin console.
  - `.env.example` used the wrong S3 variable names, and Render had no S3 settings.
  - Compose showed validation errors as success toasts.
  - Integration token fields showed an `https://` placeholder.

**Still open in Phase 1:**
- G8 mobile: React Native upgrade, push notifications (needs your Firebase project) and the Android build. These belong on their own branch.
- Run the k6 load tests on staging.
- Have Salesforce and Zendesk sandbox accounts verify the live calls, which are only tested with mocks so far.

### Phase 2: Competitive (weeks 9–16)
- G4 inbox automation (once messaging permissions are approved).
- G3 listening v2: partner data, Instagram hashtags, AI digest.
- G7 paid boosting (once ads_management is approved).
- G9 influencer v1.
- G6 AI image generation.
- G11 professional regional translations.
- G2 SOC 2 Type I report. The Type II observation window starts the day controls are in place.

**Progress (28 Nov 2026), engineering built and tested:**
- **G4 Inbox automation:**
  - Workspace opening hours (with time zones), away messages to DMs only (at most once per 12 hours), reply-time targets per priority with overdue alerts, and a footer on automated replies.
  - New rule actions: automatic reply (once a day per conversation), round-robin assignment to the least-busy member, and AI answers from a knowledge base. AI answers are drafts by default; they're sent only when clearly answerable, otherwise handed to a person and tagged `needs-human`.
  - New condition: AI message intent.
  - The rule builder now has settings for every action. Before, assign and tag rules couldn't be configured.
  - Fixed: webhook messages (Facebook, Instagram, WhatsApp) never triggered automations or notifications.
- **G9 Influencers v1:** creator CRM with stages, collaborations with briefs, fees, UTM-tagged short links and promo codes, and results per creator (clicks, plus GA4 visits, conversions, revenue and ROI). New `influencers` plan feature on Business and above (decision 4 can move it).
- **G6 AI images:** OpenAI `gpt-image-1` or Google Imagen. 50 AI credits per image, refunded on failure. Saved to the media library labelled AI-generated, optionally using brand-kit colours. Available from Media and Compose.
- **G3 Listening:**
  - "Unusual volume" alerts against a 7-day baseline.
  - AI topics per stream, cached for 6 hours.
  - Weekly digests to the workspace.
  - Blog and forum sources through the data partner.
  - Instagram hashtag search (needs Meta approval).
- **G7 Boost:** Boost on published Facebook and Instagram posts, with end date, country and age range. Each ad account has a spend limit; boosts above it need approval by someone other than their creator before they can run.
- **G11:** sidebar fully translated (es/pt/fr/hi). `pnpm --filter @voxera/web i18n:report` counts the remaining hardcoded strings: about 1,700 across 203 files.

**Still open in Phase 2:**
- Professional regional translations (vendor) and moving the remaining strings onto translation keys.
- Live checks once access exists: Meta messaging and ads approvals, an AI key, the data partner contract, and GA4 on staging.
- SOC 2 Type I (vendor).

**If Meta approval slips:** G4 inbox automation, G7 boosting and Facebook reviews wait. Move these forward instead, since none needs Meta: G3 news, blog and forum listening; G9 influencer v1; Freshdesk and HubSpot (G5); and AI images (G6). Re-plan at the week-8 checkpoint.

**Exit:** every row of the parity checklist is either done or has a dated plan.

### Phase 3: Enterprise (weeks 17–26)
- G2 SOC 2 Type II observation running. The **report lands around weeks 32–36**, outside this phase; enterprise deals use the Type I report plus an auditor's letter until then.
- G9 influencer discovery (v2).
- Advanced chatbot flows (multi-step, CRM-aware).
- Enterprise SLAs and a dedicated support process.

**Exit:** able to pass an enterprise security review and RFP, using the Type I report plus the in-progress letter.

---

## Parity checklist (Phase 2 exit test)

_Updated 2026-11-28 after Phase 2. Remaining work is planned in [completion-plan.md](completion-plan.md); E and C numbers refer to it._

Each row is marked "done", "partial" or "missing", with a dated plan for anything not done. To be agreed in Phase 0.

| Capability | Hootsuite Professional | Sprout Standard | Voxera today | Gap |
|---|---|---|---|---|
| Publish to all major networks with approvals | ✓ | ✓ | Built; awaiting network reviews | G1 |
| Unified inbox with assignment | ✓ | ✓ | ✓ | — |
| Inbox automation and chatbots | ✓ | Partial | Rules, SLA, routing, AI answers; multi-step flows in E7 | G4 |
| Social listening (social + news, blogs, forums) | ✓ | Premium tier | Built (spikes, topics, digests, IG hashtags); needs partner contract and Meta approval | G3 |
| Analytics and PDF reports | ✓ | ✓ | ✓ | — |
| Web traffic from GA4 | ✓ | ✓ | ✓ | — |
| CRM and helpdesk integrations | ✓ | ✓ | Zendesk, Salesforce, HubSpot basic; Freshdesk, two-way sync, HubSpot deals in E1 | G5 |
| Image editor and AI images | ✓ | Partial | ✓; video trim and cover frame in E3 | G6 |
| Paid boosting | ✓ | ✓ | Meta ✓; LinkedIn and results view in E2, E10 | G7 |
| Mobile apps with push and approvals | ✓ | ✓ | iOS with push code (RN 0.88); Android, Firebase, offline in E5, E13 | G8 |
| Review management | Partial | ✓ | Google and Facebook; Trustpilot, Yelp, PDF report in E4 | G10 |
| Employee advocacy | Add-on | Add-on | ✓ | — |
| Influencer management | Add-on | Add-on | v1 ✓; discovery in E11 | G9 |
| SSO, audit log, SOC 2 report | ✓ | ✓ | SSO, audit log, status page; SOC 2 in Track C | G2 |

## Decisions needed from leadership

1. **Team size.** The timeline assumes 5 engineers plus a designer, with the 25% buffer included. With fewer people, Phase 2 slips proportionally.
2. **Budget:**
   - SOC 2 vendor and auditor.
   - Listening data partner.
   - Influencer data API.
   - Translation vendor.
   - Image-editor licence (or an open-source editor plus more engineering time).
3. **Paid X API tier**, which is required for X publishing and listening at scale.
4. **Pricing of new add-ons:** whether listening, influencers and ads boosting are included in Business or sold as add-ons (competitors sell them separately). Choosing add-ons adds G13 (about 2 ew).

**Deadline for all four decisions: end of week 2.** Vendor lead times and Phase 1 staffing depend on them.

## Kept as differentiators (don't lose these)
- Per-organization pricing, not per seat.
- India-first: INR, UPI and 12 languages.
- Broadest network coverage (14).
- Agency white-label and client portal.
- Enterprise controls included rather than locked behind custom contracts.
- Choice of AI provider.
