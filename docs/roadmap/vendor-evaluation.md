# Vendors and Contracts (Track V)

**Date:** 2026-11-28 · **For:** founder and leadership (decision 2: budget) · **Follows:** [completion-plan.md](completion-plan.md)

This covers every outside vendor the completion plan depends on: who to talk to, what it should cost, what to ask, and which contract terms to insist on. Prices come from vendor pages and third-party comparisons checked on 2026-11-28. Many vendors only quote through sales, so **treat every number as a planning range and get written quotes**.

---

## 1. Recommendations at a glance

| Slot | Recommended | Runner-up | Planning cost (year 1) | Lead time | Engineering after signing |
|---|---|---|---|---|---|
| **V1** Listening data (news, blogs, forums) | **Webz.io**: one contract for news, blogs, forums and reviews; usage-based | NewsAPI.ai (news only, from about $90/month) | $1,200–$12,000, depending on volume | Days (self-serve) to 2 weeks (volume plan) | Adapter behind `data-partner.service.ts` (E16, about 1 ew) |
| **V2** Influencer discovery | **Modash API**: published pricing, large public creator database | HypeAuditor (sales-only pricing); Phyllo for creator-consented data later | About $10,000–$16,000 | 1–2 weeks | Discovery search and "add to list" (E11, about 3 ew) |
| **V3** Translation | **Crowdin** (translation management) **plus an Indian agency** with native reviewers | Lokalise plus an agency | $6,000–$12,000 one-time, then about $1,000/year | 2–4 weeks for the first delivery | Export and import of keys (E15, about 1 ew) |
| **V4** SOC 2 platform and auditor | **Sprinto** (lowest entry price, strong in India) plus its partner auditor | Vanta, if most enterprise buyers are in the US | Platform $5,000–$12,000/year; audit $10,000–$25,000 | 1–2 weeks to sign; Type I around week 10 | Agent installs and fixing controls (Track C) |
| **V5** Penetration test | **A CERT-In empanelled firm**, empanelled for *Penetration Testing / VAPT*, not just "audit" | A global testing service (for example Cobalt) if US buyers ask for one | ₹3–8 lakh for web, API, both consoles and mobile | Book 3–4 weeks ahead | Fix high and critical findings, then a retest |

**Year-1 total for Track V: roughly $35,000–$75,000** (₹30–65 lakh), plus the network costs in section 2. The biggest swing is listening volume.

---

## 2. What the research changed in the plan

These matter more than the vendor picks:

1. **X has dropped fixed tiers (decision 3 changes).** Since February 2026 new X developers pay per request; the old $200 Basic tier moved to pay-per-use in June 2026. Reported rates:
   - About **$0.015 per post**, and about **$0.20 per post that contains a link**.
   - About **$0.005 per post read**.
   - Monthly read caps of 2–3 million, with Enterprise from about $42,000/month above that.

   Most Voxera posts carry a tracked link, so **1,000 X posts cost about $200**. Listening on X costs $5 per 1,000 posts read. The decision is no longer "buy a tier". It's "how much X spend per plan, and do we pass it on". **Engineering follow-up:** meter X calls per organization and cap them by plan. This is a new item, about 1 ew.
2. **Yelp's API is now paid.** Reports say there's no free access and plans start around $229/month. The reviews endpoint still only returns 3 excerpts. Recommendation: **keep Yelp switched off** (no `YELP_API_KEY`) until a customer asks for it, then sell it as an add-on (E8).
3. **Trustpilot replies need two things we don't control:**
   - The *customer* needs a Trustpilot plan that includes API access.
   - Voxera has to join Trustpilot's **Trusted Integration Program** to act for many businesses.

   **Apply now.** Until then, Trustpilot works only for customers on Trustpilot's API plans, through our app key.
4. **Reddit isn't a cheap start.** Commercial access is by written agreement, reported at about $12,000 minimum with about two to four weeks for approval. Drop it from the listening plan for now; Webz.io's forum coverage fills most of the gap.
5. **Translations already in the app need a native review.** The Spanish, Portuguese, French and Hindi strings added in Sprints A and B (about 300 keys) were written by Claude, not a translator. Add them to the V3 scope for native review before we market in those languages.

---

## 3. Each slot in detail

### V1 Listening data

| | Webz.io | NewsAPI.ai (Event Registry) | Reddit official |
|---|---|---|---|
| Coverage | News, blogs, forums, reviews | News (strong global coverage) | Reddit only |
| Pricing (reported) | Usage-based: about $0.001 per search call plus $0.0005 per result; $5 free credit each month; custom for high volume and archives | Free 2,000 searches; paid from about $90/month | About $12,000 minimum, then about $0.24 per 1,000 calls; approval needed |
| Fit | One contract covers three of our listening kinds | Cheapest way to start news only | Defer |

**Ask:**
- Commercial redistribution rights. We show snippets and links to many customers: is that allowed, and how long can we store results?
- Rate limits per minute, and whether webhooks or streaming are available for near-real-time alerts.
- Language coverage for Hindi and the other Indian languages, and Indian news sources specifically.
- What a sentiment field costs, if any (we already run our own).
- Price at 1M, 5M and 20M results a month.

**Must have in the contract:**
- Snippet display and a 90-day cache allowed.
- No exclusivity.
- 30-day notice of price changes.

### V2 Influencer discovery

| | Modash | HypeAuditor | Phyllo |
|---|---|---|---|
| Data | Public profiles: search by niche, location, audience country, engagement; fake-follower signals | Similar, strong on audience quality | Consented: creators connect their own accounts; exact private metrics |
| Pricing (reported) | Raw API about $10,000/year for 40,000 requests a month; Discovery API about $16,200/year for 3,000 credits a month | Sales-only; reports range from $200 to $400 a month as an entry point | From about $199/month, usage-based |
| Fit | Best match for E11 discovery | Get a quote to negotiate Modash down | Later: verified metrics for creators already in a campaign |

**Ask:**
- What uses a credit: searches, profile views, audience reports?
- Can results be stored, and for how long, once a creator is added to a customer's list?
- Coverage for Indian creators on Instagram and YouTube (our core market).
- What's allowed under each platform's terms. Get their written position on Instagram/TikTok data sourcing, since that's our risk if a platform objects.

**Must have in the contract:**
- An indemnity for how their data was collected.
- The right to keep data already added to a customer's CRM.
- Credits roll over at least one month.

### V3 Translation

**Setup:** a translation management tool where translators work on our keys, plus a human agency for the 7 regional languages (Tamil, Telugu, Gujarati, Bengali, Malayalam, Odia, Kannada). The same agency gives a native review of Hindi, Spanish, Portuguese and French.

**Volume:** about 1,600 remaining strings plus about 600 existing keys plus about 3,000 words of help articles, so **about 15,000 words**.
- 15,000 words × 7 regional languages ≈ 105,000 words.
- Review of the 4 existing languages ≈ 25,000 words.

**Rates:**
- Indian agencies quote about ₹2–5 a word (about $0.03–0.06).
- International agencies quote about $0.09–0.12 a word for Hindi or Telugu.
- **Planning total: $6,000–$12,000 one-time.**

**Tools:**
- Crowdin: free tier, paid from about $50/month; better for many contributors and vendors.
- Lokalise: from about $120/month; more polished UI workflow.

**Ask the agency:**
- Native speakers in each language, with a separate reviewer.
- Experience with software UI (short strings, placeholders like `{name}`).
- Turnaround for 15,000 words, and the cost for ongoing small batches.
- Whether they work inside Crowdin or Lokalise.

**Must have in the contract:**
- We own the translations.
- Free fixes for errors found within 60 days.
- Confidentiality covering unreleased features.

### V4 SOC 2

| | Sprinto | Vanta | Drata |
|---|---|---|---|
| Entry price (reported) | About $5,000–$8,000/year, with startup discounts; about ₹2–5 lakh | About $10,000–$15,000/year | About $7,500–$15,000/year |
| Strengths | Lowest price; India and APAC presence; guided policies | Deepest integrations; largest US auditor network; most recognised by US buyers | Cheaper as frameworks are added (ISO 27001 later) |

**Audit:**
- Separate fee, about $10,000–$25,000 for Type I then Type II from a partner auditor.
- Budget about $20,000–$40,000 in year 1 for platform and audit together.

**Ask:**
- Integrations with MongoDB Atlas, Render, Vercel, GitHub, Google Workspace and AWS. Render is the one most likely missing.
- Policy templates included?
- Auditor price bundled?
- Does a customer-facing trust page come included?

**Must have in the contract:**
- Multi-year price lock or capped increases.
- An exit with an evidence export.
- Auditor independence: the auditor is contracted separately or clearly independent.

### V5 Penetration test

**Scope:**
- Web app and API, including tenant isolation between organizations.
- Admin and ops consoles, including staff 2FA.
- Mobile apps (iOS and Android).
- OAuth and SSO flows.

That is a mid-sized multi-tenant platform: **₹3–8 lakh, 2–4 weeks**.

**CERT-In empanelment:**
- Only legally needed for regulated Indian buyers (banking and finance, telecom, government).
- India-first enterprise and BFSI deals will ask for it, so choose an empanelled firm.
- Check it's empanelled for *Penetration Testing / VAPT*, not just "Information Security Audit".

**Ask:**
- A retest included after fixes.
- A report fit to share with customers (executive summary plus a letter of attestation).
- Named testers with OSCP or CREST certification.
- Grey-box testing with two test organizations, to try cross-tenant access.

**Must have in the contract:**
- Rules of engagement: staging only, no production data, testing windows.
- An NDA.
- Findings delivered through a private channel.
- Liability cover for any damage caused during testing.

---

## 4. Contract checklist (every vendor that touches customer data)

Voxera handles personal data of Indian and EU users, so V1, V2 and V3 contracts need the following:

- [ ] **Data processing agreement**, covering India's DPDP Act 2023 and GDPR. For EU data: Standard Contractual Clauses.
- [ ] **List of sub-processors**, and notice before adding new ones.
- [ ] **Where data is stored and processed.** Ask for India or EU options if enterprise customers need them.
- [ ] **Security:** encryption in transit and at rest; their own SOC 2 or ISO 27001 report (we need it for our SOC 2 vendor review).
- [ ] **Breach notice within 72 hours** (our incident runbook depends on it).
- [ ] **Data deletion** on request and at the end of the contract, with written confirmation. Our Meta data-deletion callback relies on vendors deleting too.
- [ ] **Uptime and support:** a stated SLA and a support contact. Credits if the SLA is missed.
- [ ] **Pricing:** price lock for 12 months, increase cap after that, usage alerts before overage.
- [ ] **Exit:** terminate for convenience with 30–90 days' notice, data export in a standard format.
- [ ] **Liability:** a cap of at least 12 months' fees; uncapped for data breaches they cause, where they'll agree.
- [ ] **Their use of our data:** none to train their models, and no resale.

Each signed contract should be logged in the SOC 2 vendor register (Track C1).

---

## 5. Next steps

| When | Who | What |
|---|---|---|
| This week | Founder | Approve the budget range in section 1 (decision 2). Decide X spend per plan (decision 3 as reframed in section 2). |
| This week | Founder | Apply to Trustpilot's Trusted Integration Program. Request quotes: Webz.io, Modash (with a HypeAuditor quote for leverage), Sprinto and Vanta, and 2 CERT-In firms. |
| Week 2 | PM | Pick a translation tool (Crowdin trial) and send the string export to 2 agencies for a sample quote and test translation. |
| Weeks 2–4 | Founder | Sign V4 first: its lead time drives the SOC 2 date. Then V1 and V5, then V2 and V3. |
| After each signing | Engineering | V1 → E16 adapter; V2 → E11; V3 → E15; V5 → book staging for the test window. New item: X usage metering per plan. |

## Sources

Checked 2026-11-28. Most are third-party comparisons, so confirm with each vendor.

- Listening:
  - [Webz.io: News API pricing](https://webz.io/blog/news-search-api/news-api-pricing-investigation-budget/)
  - [Geekflare: global news APIs 2026](https://geekflare.com/guides/global-news-api/)
  - [NewsAPI.ai plans](https://newsapi.ai/plans)
  - [Reddit API pricing guide 2026](https://www.techloy.com/reddit-api-pricing-in-2026-complete-guide-for-developers-and-businesses/)
- Influencer data:
  - [Kolect: Modash vs HypeAuditor 2026](https://www.kolect.ai/compare/modash-vs-hypeauditor)
  - [Influencers.club: influencer marketing APIs 2026](https://influencers.club/blog/influencer-marketing-apis/)
  - [Phyllo: social data API pricing](https://www.getphyllo.com/post/social-data-api-pricing)
- SOC 2:
  - [Cavanex: Vanta vs Drata vs Secureframe vs Sprinto](https://cavanex.com/blog/soc-2-compliance-platforms-compared-2026)
  - [Matrixgard: SOC 2 cost for an Indian startup](https://matrixgard.com/blog/soc2-india-cost-2026/)
  - [Sprinto cost 2026](https://soc2compliancecost.com/sprinto-cost)
- Penetration testing:
  - [Astra: CERT-In empanelled pentest companies](https://www.getastra.com/blog/compliance/cert-in-pentesting-companies/)
  - [Cybersecify: pentest cost India 2026](https://cybersecify.com/blog/penetration-testing-cost-india-2026/)
- Translation:
  - [Tomedes: Telugu](https://www.tomedes.com/languages/telugu)
  - [MarsTranslation: Hindi](https://www.marstranslation.com/language/hindi-translation-services)
  - [ToolRadar: Crowdin vs Lokalise](https://toolradar.com/compare/crowdin-vs-lokalise)
- Networks:
  - [X API pricing 2026 (Postproxy)](https://postproxy.dev/blog/x-api-pricing-2026/)
  - [X pay-per-use rates (DEV)](https://dev.to/xcropio/twitter-x-api-pricing-2026-pay-per-use-rates-enterprise-and-cost-per-tweet-2eam)
  - [TechCrunch: Yelp API charges](https://techcrunch.com/2024/08/02/yelps-lack-of-transparency-around-api-charges-angers-developers)
  - [Supergood: Yelp API scorecard](https://supergood.ai/api-report-card/yelp)
  - [Trustpilot API module overview](https://developers.trustpilot.com/api-module-overview/)
  - [Trustpilot integration partners](https://developers.trustpilot.com/become-an-integration-partner)
