# Vendor register (SOC 2)

**Owner:** founder · **Reviewed:** 2026-11-28 · **Review again:** every quarter, and whenever a vendor is added.

Every outside service that stores or processes Voxera or customer data. The paid vendors the app calls are also managed in the admin console under **Vendors**: switches, keys, budgets, bills and value. This page is the compliance view: what each vendor touches and which paperwork we hold.

"To collect" means we haven't stored the document yet. Each one is a SOC 2 task: file it in the compliance platform once it's chosen.

## Core infrastructure

| Vendor | Used for | Customer data it holds | Sub-processor | DPA | Their SOC 2 / ISO | Notes |
|---|---|---|---|---|---|---|
| MongoDB Atlas | Main database | All account and content data | Yes | To collect | To collect | Backups: `.github/workflows/mongodb-backup.yml`; restore drill pending (E12) |
| Render | Hosting: API, worker, admin and ops consoles | In transit; env secrets | Yes | To collect | To collect | No compliance-platform integration; monthly evidence via `apps/admin-api/src/scripts/render-evidence.ts` |
| Vercel | Hosting: web app | In transit | Yes | To collect | To collect | |
| Redis provider (Render Key Value) | Queues, rate limits, cache | Short-lived job data | Yes | Covered by Render | Covered by Render | |
| AWS S3 (or S3-compatible) | Media storage | Customer media files | Yes | To collect | To collect | |
| GitHub | Source code, CI | None (code only) | No | To collect | To collect | Branch protection on `main` to be turned on |

## Product vendors

| Vendor | Used for | Customer data it holds | Sub-processor | DPA | Their SOC 2 / ISO | Notes |
|---|---|---|---|---|---|---|
| OpenAI / Anthropic / Google AI | AI drafting, classification, images | Prompt text (post drafts, messages for intent) | Yes | To collect | To collect | Choice of provider per organization; confirm no training on API data |
| SendGrid | Transactional email | Email addresses, notification text | Yes | To collect | To collect | |
| Stripe / Razorpay | Billing | Billing contact, payment metadata (cards stay with them) | Yes | To collect | To collect | |
| Firebase Cloud Messaging | Push notifications | Device tokens, notification text | Yes | Google Cloud terms | Google | Off until a Firebase project is set up |
| X API | Publishing, listening | Posts and account tokens | Yes | Developer terms | n/a | Pay-per-use; metered per organization |
| Meta, LinkedIn, TikTok, YouTube, Pinterest, Threads | Publishing, inbox, analytics | Posts, messages, account tokens | Yes (as platforms) | Platform terms | n/a | Data deletion callbacks: `/api/v1/meta/data-deletion` |
| Zendesk / Freshdesk / Salesforce / HubSpot | CRM and helpdesk sync (customer's own accounts) | Conversation transcripts the customer sends | Customer's processor | Customer's contract | n/a | Only when the customer connects them |
| Trustpilot / Yelp | Review sync | Public reviews | Yes | To collect | To collect | Yelp kept off until sold as an add-on |
| Webz.io / NewsAPI.ai | Listening data | Search keywords | Yes | To sign with contract | To collect | Off until signed (admin console → Vendors) |
| Modash | Influencer discovery | Search filters | Yes | To sign with contract | To collect | Not built yet |

## Operations vendors

| Vendor | Used for | Data | DPA | Notes |
|---|---|---|---|---|
| Slack | Alerts (monitor, vendor budgets) | Alert text, no customer content | To collect | `ALERT_SLACK_WEBHOOK_URL` |
| Google Workspace | Email, documents | Company data | To collect | |
| SOC 2 platform (Sprinto or Vanta) | Compliance evidence | Employee and system metadata | With contract | Track V4 |
| Penetration test firm | Security testing | Staging only, no production data | NDA with contract | Track V5 |
| Translation agency / Crowdin | UI translation | UI text only | With contract | Track V3 |

## When adding a vendor

1. Add it here with the data it touches.
2. Get the DPA (and their SOC 2 or ISO report) before production data reaches them.
3. If the app calls it, add it to the vendor catalog (`packages/constants/src/vendors.ts`) so it appears in the admin console with a budget.
4. Check the Privacy page (`apps/web/app/(legal)/privacy/page.tsx`, section 3) still covers it. Today that page lists provider categories, not names. A named sub-processor list is what enterprise buyers and GDPR requests ask for: publish this register's "Sub-processor = Yes" rows as that list after the lawyer's review of the legal pages (completion plan U3).
