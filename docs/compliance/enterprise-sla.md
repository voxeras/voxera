# Voxera Enterprise service level agreement

**Status:** Draft v0.1 (2026-11-29). Needs legal review before it's offered to customers or published next to the status page. It becomes part of an Enterprise order form by reference; if the order form says something different, the order form wins.

## 1. Scope

This SLA applies to customers on the **Enterprise** plan with a paid, active subscription. It covers the Voxera web app and API in production ("the Service"). Business-plan customers get the support targets in §4 (Priority tier) but not the uptime commitment or service credits.

## 2. Uptime commitment

Voxera will make the Service available **99.9%** of the time in each calendar month (UTC).

**Monthly uptime %** = (total minutes in the month − downtime minutes) ÷ total minutes in the month × 100.

**Downtime** is a minute in which Voxera's monitoring finds the web app or API unavailable (returns errors or doesn't respond) from outside our network, as shown on the public status page. A minute in which a core function (signing in, creating or scheduling posts, publishing scheduled posts, the unified inbox) fails for most customers also counts, even if the health check passes.

### Exclusions

Downtime doesn't include unavailability caused by:

1. Scheduled maintenance announced on the status page at least **72 hours** ahead, up to 4 hours a month, held where possible between 18:00 and 02:00 UTC on a weekend.
2. Social networks, review sites and other third-party platforms (for example Meta, X, LinkedIn, TikTok, Google, YouTube, Pinterest, Yelp, Trustpilot), including their outages, rate limits, API changes and review or approval decisions.
3. The customer's own systems, networks, credentials, single sign-on provider, or use of the Service against the documentation or the terms.
4. Suspension under the terms (for example non-payment or abuse).
5. Events beyond Voxera's reasonable control (force majeure).
6. Beta, preview or trial features.

## 3. Service credits

If monthly uptime falls below the commitment, the customer gets a credit against the Enterprise subscription fee for that month:

| Monthly uptime | Credit |
|---|---|
| Below 99.9% and at or above 99.0% | 10% |
| Below 99.0% and at or above 95.0% | 25% |
| Below 95.0% | 50% |

- **How to claim:** email support (or open a ticket in the app) within **30 days** after the end of the month, with the dates and times affected. Voxera confirms against its monitoring records within 15 working days.
- Credits are applied to the next invoice; they aren't paid out in cash and don't carry over after the subscription ends.
- Credits for a month are capped at 50% of that month's fee.
- Service credits are the customer's **sole and exclusive remedy** for a failure to meet the uptime commitment. If uptime is below 95% in three consecutive months, the customer may also terminate the affected subscription and receive a refund of prepaid fees for the remaining term.

## 4. Support response targets

Support tickets get first-response and resolution targets by plan and priority. These match the targets Voxera's support team works to (`packages/constants/src/support-sla.ts`). Hours are calendar hours; Business and Enterprise are covered every day.

**Enterprise (Premium support)**: target met for at least 95% of tickets each month

| Priority | Example | First response | Resolution target |
|---|---|---|---|
| Urgent | Service unusable, publishing stopped, suspected security issue | 1 hour | 8 hours |
| High | A major feature broken with no workaround | 4 hours | 24 hours |
| Normal | A feature not working as expected, with a workaround | 8 hours | 72 hours |
| Low | Questions, how-to, feature requests | 24 hours | 120 hours |

**Business (Priority support)**: 90% target

| Priority | First response | Resolution target |
|---|---|---|
| Urgent | 4 hours | 24 hours |
| High | 8 hours | 48 hours |
| Normal | 12 hours | 96 hours |
| Low | 24 hours | 168 hours |

For reference, Pro (Standard support, 85%) and Free (Community, 80%) have longer targets and aren't covered by this SLA.

"Resolution" means the problem is fixed, a workaround is in place, or Voxera has explained that the cause is outside the Service (for example a network outage). Support response targets aren't eligible for service credits; repeated misses are handled through the customer's account manager.

## 5. Incident communication

- Incidents affecting the Service are posted on the public status page, with updates at least every **30 minutes** for a full outage and every **2 hours** for a partial one, until resolved.
- Enterprise customers are emailed directly for major incidents and receive a written incident summary within **5 working days**.
- Security incidents involving customer personal data are notified as set out in the Data Processing Agreement.

## 6. Data protection and recovery

- Customer data is backed up continuously, with a recovery point objective of **15 minutes** and a recovery time objective of **1 hour** for the core Service.
- Restore procedures are tested at least every quarter.

These are objectives, not credit-bearing commitments.

## 7. Changes

Voxera may update this SLA, but won't reduce the uptime commitment or the credits for an Enterprise customer during their current subscription term.
