# Incident runbook

**Version:** 0.1 (draft, 2026-11-29) · **Owner:** Engineering lead · Rules this runbook follows: [incident response policy](../compliance/policies/incident-response-policy.md)

## 0. On-call

| Item | Today | Target |
|---|---|---|
| Who | Engineering lead (primary), founder (backup) | Weekly rotation once there are 3+ engineers |
| Alerts | Admin monitor checks api, web, database, publishing and inbox every minute; every change posts to Slack (`ALERT_SLACK_WEBHOOK_URL`); an **outage** pages on-call through PagerDuty (`PAGERDUTY_ROUTING_KEY`) or Opsgenie (`OPSGENIE_API_KEY`) and resolves the page on recovery | ⬜ Choose PagerDuty or Opsgenie and set its key on admin-api |
| Status page owner | Founder (communications); engineering lead if the founder can't be reached in 15 minutes | — |
| Hand-off | Note open incidents and anything odd in `#ops` at the end of each on-call week | — |

## 1. Declare

1. Alert fires or someone reports a problem → the on-call engineer looks within 15 minutes (any time for SEV-1, working hours for SEV-3).
2. Decide the severity ([policy §2](../compliance/policies/incident-response-policy.md#2-severity)). When unsure, go higher.
3. SEV-1/SEV-2: create `#inc-YYYYMMDD-<short-name>` in Slack, post "I'm incident lead", name communications and scribe.
4. Open an incident in **admin console → Incidents** (affected components, severity, first update). That publishes it on `/status`.

## 2. Triage checklist

| Check | Where |
|---|---|
| Which components are red, and since when | Admin console → Platform health (monitor) and → SLOs (error budget used this month); `/status` |
| Recent deploys | Render and Vercel deploy logs; `git log main` |
| Errors | Error tracker (Sentry or compatible, once `SENTRY_DSN` is set): 5xx from every service, failed jobs with no retries left, browser errors; Render logs (structured JSON, filter by `requestId`); admin console → Failed jobs |
| Database | Atlas metrics (connections, CPU, slow queries); `/health/ready` on the API |
| Queues | Admin console → Queues (BullMQ waiting / failed counts); Redis memory |
| External | Network and vendor status pages (Meta, X, Google, LinkedIn, TikTok, Stripe, Razorpay, Modash, NewsAPI.ai); admin → Vendors errors |
| Security | Staff audit log, customer audit logs, unusual sign-ins, Gitleaks / Dependabot alerts |

## 3. Mitigate first, then fix

| Situation | First move |
|---|---|
| Bad deploy | Roll back: redeploy the previous commit in Render / Vercel |
| A failing vendor | Switch it off or change the fallback order in admin → Vendors |
| A failing network | Pause that network's publishing (feature flag); posts retry when it's back |
| Overloaded API | Scale the Render service; tighten rate limits |
| Queue backlog | Scale the worker; check for a poison job in failed jobs |
| Leaked secret | Rotate it at once (network app secret, vendor key, `JWT_SECRET`, Stripe/Razorpay keys); for an encryption key, add a new key to `ENCRYPTION_KEYS` and re-encrypt; revoke sessions if needed |
| Unauthorized access to customer data | Contain (disable the account or key, block the IP), preserve evidence (legal hold), then start the breach assessment (§5) |
| Data loss or corruption | Stop writes to the affected area; point-in-time restore into a new cluster ([continuity policy](../compliance/policies/business-continuity-policy.md)) |

## 4. Communicate

Update `/status` (admin → Incidents) on the cadence in the policy: SEV-1 every 30 minutes, SEV-2 every 2 hours, even when there's nothing new.

**Investigating**
> We're investigating reports of {problem} affecting {component}. Some customers may see {symptom}. Next update by {time UTC}.

**Identified**
> We've found the cause of {problem} and are working on a fix. {Workaround, if any.} Next update by {time UTC}.

**Monitoring**
> A fix is in place and {component} is recovering. Scheduled posts that were delayed are being published now. We're watching closely. Next update by {time UTC}.

**Resolved**
> This incident is resolved. Between {start} and {end} UTC, {what customers saw}. {Anything customers need to do, or "No action is needed."} We'll publish a summary of what happened and what we're changing.

**Enterprise email (SEV-1 / SEV-2)**, from the account owner or support:
> Subject: [Voxera] Incident affecting {component}: {status}
>
> Hi {name}, we wanted you to hear this from us directly. {Summary in two sentences.} Current status: {status}. You can follow updates at {status page URL}. Your account manager will follow up with the incident report within 5 working days.

**Security incident or data breach:** don't post details publicly until the founder approves the wording; follow §5.

## 5. Personal data breach

1. Within **24 hours**: founder and engineering lead decide whether personal data was exposed, whose, and how much. Write it down.
2. Notify affected customers (they're the data controllers) without undue delay, per their DPA.
3. Notify the authorities where the law requires it: India's Data Protection Board under the DPDP Act 2023 (and affected people, as the rules require); EU supervisory authority within **72 hours** of becoming aware, where GDPR requires it. Get legal advice.
4. Keep the evidence and the decision record.

## 6. Close

1. Confirm the monitor is green for 30 minutes and backlogs are drained.
2. Mark the incident resolved in admin → Incidents (resolution note).
3. Schedule the post-incident review within 5 working days.

## 7. Post-incident review template

```
Incident: {title}            Severity: SEV-{n}     Lead: {name}
Start / detected / mitigated / resolved (UTC): …
Customer impact: who, what, how long; SLA credit owed? (see enterprise-sla.md)
Timeline: …
Root cause (5 whys): …
What went well: …
What went badly / where we got lucky: …
Actions (owner, due date, ticket): …
```

Blameless: describe what the system and process allowed, not who to blame.

## 8. Tabletop exercise (first practice run)

**Run it:** 60 minutes, engineering lead + founder (+ support lead). One person facilitates and reveals each inject; others talk through what they'd do using this runbook. Record answers and gaps.

**Scenario: "The leaked token"**

| Time | Inject | Questions |
|---|---|---|
| 0:00 | 09:10 UTC. The monitor shows publishing degraded. Several customers report posts going out late. | Severity? Who leads? Do we open a status page incident yet? |
| 0:10 | Queue shows 4,000 waiting publish jobs. A deploy went out at 08:55. | Roll back or investigate? Who decides? What do we post on /status? |
| 0:20 | Rollback helps a little. A Gitleaks alert says a commit from last night contains what looks like a Meta app secret. | Severity now? What do we rotate, in what order? What breaks when we rotate it? |
| 0:35 | Meta's logs show token calls from an unknown IP overnight. | Is this a personal data breach? Who decides, by when? Which customers? What must we tell them, and the authorities? |
| 0:45 | An Enterprise customer emails asking whether their data was affected. | Who replies, with what? What does the SLA say about credits? |
| 0:55 | Wrap-up | What in this runbook was missing, wrong or slow? Actions with owners. |

**Record:** date, participants, gaps found, actions. Repeat yearly with a new scenario (database restore, Render region outage, vendor bill spike, insider misuse of the ops console).

| Date | Scenario | Participants | Findings / actions |
|---|---|---|---|
| ⬜ | The leaked token | | |
