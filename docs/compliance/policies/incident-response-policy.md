# Incident response policy

**Version:** 0.1 (draft) · **Owner:** Engineering lead · **Approver:** Founder

The step-by-step procedure is the [incident runbook](../../runbooks/incident-response.md). This policy sets the rules it follows.

## 1. What counts as an incident

Any event that harms, or could harm, the availability of Voxera, the confidentiality or integrity of customer data, or our security: outages and degradation, data exposure or loss, compromised accounts or keys, malicious activity, and serious vendor failures.

## 2. Severity

| Severity | Definition | Examples | Response |
|---|---|---|---|
| **SEV-1** | Service down for most customers, or customer data exposed or lost | API or web down; publishing stopped for everyone; a leaked secret with access to customer data; data from one organization visible to another | Page on-call at once; incident lead within **15 minutes**; status page within **30 minutes**; updates every 30 minutes |
| **SEV-2** | A major feature broken or badly degraded for many customers; a contained security issue | Inbox not ingesting; one network failing to publish; a vulnerability with no evidence of exploitation | Incident lead within **1 hour**; status page within **1 hour**; updates every 2 hours |
| **SEV-3** | Minor or partial impact with a workaround | Slow analytics; one integration erroring | Handled in working hours as a ticket |

When unsure, pick the higher severity; it can be lowered later.

## 3. Roles

- **Incident lead** (on-call engineer by default): owns the incident until it's closed, decides severity, coordinates the fix.
- **Communications** (founder or support lead): status page and customer messages.
- **Scribe:** keeps the timeline in the incident channel.

One person may hold more than one role in a small team, but the lead is always named.

## 4. Communication

- Internal: a dedicated Slack channel per SEV-1/SEV-2 (`#inc-<date>-<short-name>`).
- Customers: the public status page (admin console → Incidents), plus direct email to Enterprise customers for SEV-1 and SEV-2.
- Personal data breaches: assess within 24 hours whether the breach must be reported. Under India's DPDP Act 2023, notify the Data Protection Board and affected people as the rules require; under GDPR, notify the supervisory authority within 72 hours where required. Notify affected customers (as data controllers) without undue delay, per their DPA. The founder decides, with legal advice.

## 5. Evidence

Keep logs, audit records and the timeline. Don't delete data related to a security incident; place a legal hold if needed (Settings → Legal holds).

## 6. After the incident

Every SEV-1 and SEV-2 gets a blameless post-incident review within **5 working days**, using the template in the runbook: timeline, impact, root cause, what went well, actions with owners and due dates. Actions are tracked to completion.

## 7. Practice

Run at least one tabletop exercise a year (the first one is in the runbook) and after major changes to the on-call setup. Record the date, participants and findings.
