# Phase B checklist: start the long waits

**Part of:** [remaining-work-plan.md](remaining-work-plan.md) · **Updated:** 2026-11-29

Phase B is about submitting everything with a multi-week lead time. Every task here is done in an outside account (Meta, TikTok, LinkedIn, Google, X, Trustpilot, vendors, Apple, Google Play, Firebase), so engineering can't submit them. What engineering prepared is in the right column; the rest needs you.

## Status

| # | Task | Status | Blocked by | Prepared |
|---|---|---|---|---|
| **B1** | Meta Business verification, then App Review | ⛔ Not started, blocked | Real legal details (A5 uses dummy data); production domain on HTTPS; Business verification documents | [Review kit §2](../compliance/network-review-kit.md): every permission mapped to its feature and screencast; deletion and deauthorize callbacks built |
| **B2** | TikTok audit; LinkedIn Community Management API **and** Advertising API; YouTube OAuth verification and quota | ⛔ Not started, blocked | Same as B1 (all reviewers check the legal pages) | Review kit §3, §4, §6: scopes, use-case text, screencast scripts |
| **B3** | X API billing (pay-per-use) | ⏳ Ready to do | Decision 3 budget | Metering, fair-use caps per plan, budget hard cap and usage pull are built |
| **B4** | Trustpilot partner program application | ⏳ Ready to do | — | Application text below; connect and reply flow built |
| **B5** | Sign the SOC 2 platform; book the pen-test firm | ⏳ Ready to do | Budget | Picks and contract checklist in [vendor-evaluation.md](vendor-evaluation.md); pen-test scope in [pentest-scope.md](../security/pentest-scope.md); pen test itself needs staging (postponed) |
| **B6** | Sign Webz.io (or NewsAPI.ai), Modash and the translation agency; send English files | ⏳ Ready to do | Budget | Adapters built and tested against recorded responses; English files listed below |
| **B7** | Firebase project; Apple and Google developer accounts; Android upload key | ⏳ Ready to do | — | Steps below; app IDs and signing are already wired |
| **B8** | Freshdesk, HubSpot, Zendesk and Salesforce sandbox accounts | ⏳ Ready to do | — | Steps below |

**Order that saves the most time:** do B3–B8 now (none is blocked). Do the A5 real legal details, then B1 and B2 the same week, because those reviews take 2–12 weeks.

---

## B1–B2. Network reviews

Everything per network is in the [network review kit](../compliance/network-review-kit.md), including the submission tracker. Before submitting any of them:

1. Replace the dummy legal details with the real ones (A5) on production, then run:
   ```bash
   node scripts/staging/check-staging.mjs --api <production API> --web <production web> --strict-legal
   ```
   It must show no Legal warnings.
2. Create the reviewer test account on production (`meta-review@<your-domain>`, Business plan) with a test Page, Instagram account, LinkedIn Page, TikTok and YouTube channel connected. Put its login in each review's notes.
3. Record the screencasts with the scripts in the kit (one per permission group, no cuts in the sign-in step).

Separate submissions to file (all in the kit's tracker):

| Network | Submissions |
|---|---|
| Meta | App Review (Pages, Instagram, Messenger, Threads, WhatsApp); Instagram Public Content Access (hashtags); Marketing API `ads_management` / `ads_read` (boosting) |
| TikTok | Content Posting API audit (public posting) |
| LinkedIn | Community Management API (Company Pages); Advertising API (boosting) |
| Google | OAuth verification (YouTube + Business Profile scopes); YouTube quota extension; Business Profile API access form |
| Pinterest | Standard access |

## B3. X API billing

1. In the X developer portal, set up pay-per-use billing (or buy credits) on the project Voxera uses.
2. Decide the monthly budget. Starting point: expected organizations × their plan's X post allowance × $0.07 (blended post cost), plus 20%. Plan allowances are in [pricing-benchmark.md](pricing-benchmark.md).
3. Admin console → Vendors → X → **Control**: set that budget, turn **hard cap** on. → **Keys**: save the app bearer token (for usage reports).

## B4. Trustpilot partner application

Apply at Trustpilot's integrations / partner program. Suggested text:

> **Product:** Voxera, a social media management platform for businesses and agencies (publishing, unified inbox, listening, reviews).
> **Integration:** businesses connect their own Trustpilot Business account (OAuth, business user consent). Voxera reads their reviews to show them next to Google and Facebook reviews, alerts the team to low ratings, drafts replies with AI that a person approves, and posts the reply through the Business API. We never edit or remove reviews, we credit Trustpilot wherever its reviews appear, and we delete a business's Trustpilot data when it disconnects.
> **Users:** marketing and customer teams at small and mid-sized businesses and agencies, India-first.

After approval, save the partner API key and secret in admin → Vendors → Trustpilot → Keys.

## B5. SOC 2 platform and pen test

| Item | Pick (from the vendor evaluation) | Ask for |
|---|---|---|
| SOC 2 platform | **Sprinto** (runner-up Vanta) | Type I timeline, partner auditor, which of our controls are already met (security CI, access reviews, audit log, status page) |
| Pen test | A **CERT-In empanelled** firm, empanelled for VAPT | Scope from [pentest-scope.md](../security/pentest-scope.md): web, API, admin and ops consoles, mobile; retest included. The test runs on staging, so book it for after staging exists. |

Use the contract checklist in [vendor-evaluation.md §4](vendor-evaluation.md) for every vendor that touches customer data.

## B6. Data vendor contracts and translation files

| Vendor | After signing |
|---|---|
| **Webz.io** (or NewsAPI.ai) | Admin → Vendors → Webz.io → Keys → save the token → Control → switch on (second person approves) |
| **Modash** | Admin → Vendors → Modash → Keys → API key → switch on |
| **Translation agency** (via Crowdin) | Send these English source files: `apps/web/lib/i18n/messages/en.json` (web app), `apps/web/lib/help/messages/en.json` (help articles), `apps/mobile/src/i18n/messages/en.json` (mobile app). Target languages: bn, gu, kn, ml, or, ta, te (es, pt, fr, hi are done; native review still wanted). Delivery comes back through Crowdin, or `pnpm --filter @voxera/web i18n:import <files>`. |

Crowdin needs `CROWDIN_PROJECT_ID` and `CROWDIN_PERSONAL_TOKEN` as GitHub repository secrets for the sync workflow.

## B7. Firebase, Apple and Google Play

App ID on both platforms: **`com.voxera.mobile`**.

1. **Apple Developer Program** (organization account, needs a D-U-N-S number) and **Google Play Console** (organization account).
2. **Firebase:** create a project → add an iOS app (`com.voxera.mobile`) and an Android app (`com.voxera.mobile`).
   - Download `GoogleService-Info.plist` (iOS) and `google-services.json` (Android) into the mobile app (the Android build already skips Firebase until the file exists).
   - Upload the APNs key (Apple Developer → Keys → APNs) to Firebase → Cloud Messaging.
   - Project settings → Service accounts → generate a key; set it (one line) as `FIREBASE_SERVICE_ACCOUNT_JSON` on the API.
3. **Android upload key** (keep the file and passwords in a password manager; never commit them):
   ```bash
   keytool -genkeypair -v -keystore voxera-upload.keystore -alias voxera-upload -keyalg RSA -keysize 2048 -validity 10000
   ```
   Then in `~/.gradle/gradle.properties` (or CI secrets): `VOXERA_UPLOAD_STORE_FILE`, `VOXERA_UPLOAD_STORE_PASSWORD`, `VOXERA_UPLOAD_KEY_ALIAS=voxera-upload`, `VOXERA_UPLOAD_KEY_PASSWORD`. The release build is already set to use these and stays unsigned without them.

## B8. CRM and helpdesk sandbox accounts

| Service | Account | What Voxera needs |
|---|---|---|
| Zendesk | Free trial or sandbox | Subdomain, agent email, API token (Admin → Apps and integrations → Zendesk API) |
| Freshdesk | Free plan | Subdomain and API key (Profile settings) |
| HubSpot | Developer test account | A private app token with scopes `crm.objects.contacts.read/write` and `crm.objects.deals.read/write` (notes land on the contact and deal timelines) |
| Salesforce | Developer Edition org | A connected app (OAuth) with callback `<API>/api/v1/crm/salesforce/callback`; `SALESFORCE_CLIENT_ID` / `SALESFORCE_CLIENT_SECRET` on the API |

Share the logins through a password manager; engineering runs the live checks in Phase C.
