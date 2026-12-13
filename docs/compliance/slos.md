# Service level objectives

**Version:** 0.1 (draft, 2026-11-29) · **Owner:** Engineering lead

SLOs are internal targets, tighter than or equal to what the [Enterprise SLA](enterprise-sla.md) promises customers. Measured over a calendar month in UTC. When a service burns more than half its monthly error budget, new feature work on it pauses until the cause is fixed.

| # | Service | SLI (how it's measured) | Objective | Error budget a month |
|---|---|---|---|---|
| 1 | Web app and API availability | Share of 1-minute admin monitor checks where `api` and `web` are operational (shown on `/status` as 90-day uptime) | **99.9%** | 43 minutes |
| 2 | API latency | p95 of API request duration (excluding uploads and exports), from request logs | **< 500 ms** | — |
| 3 | Publishing on time | Share of scheduled posts sent to the network within 5 minutes of the scheduled time, excluding network-side failures | **99.5%** | 1 in 200 posts late |
| 4 | Publishing success | Share of publish jobs that succeed or fail for a reason shown to the customer (expired token, network rejection), not an internal error | **99.9%** | — |
| 5 | Inbox freshness | p95 time from a message arriving at the network to showing in the inbox (webhook networks) | **< 2 minutes** | — |
| 6 | Background jobs | Share of jobs finished without ending in failed jobs | **99.5%** | — |
| 7 | Support first response | Share of tickets answered within the tier's first-response target (ops console → SLA report) | Premium 95%, Priority 90%, Standard 85%, Community 80% | — |
| 8 | Data durability | RPO | **15 minutes** | — |
| 9 | Recovery | RTO | **1 hour** | — |

## Where the numbers come from

All of them are on **admin console → SLOs** (any month, month to date, CSV download). On the 1st of each month the admin API saves last month's report and posts a summary to Slack (`ALERT_SLACK_WEBHOOK_URL`). Code: `apps/admin-api/src/modules/slo/`; command line: `tsx apps/admin-api/src/scripts/slo-report.ts [YYYY-MM] [--save]`.

| # | Source |
|---|---|
| 1 | Monitor checks of `api` and `web` every minute (`service_checks`); a minute is down if either is in outage. Gaps in monitoring are reported as coverage, not counted as uptime |
| 2 | Every API request's duration, kept as an hourly histogram (`api_latency`; uploads, exports, streams and health checks excluded). p95 is the upper bound of the bucket it falls in. Falls back to the monitor's health probe when no timings exist |
| 3 | Published posts scheduled in the month: `publishedAt` within 5 minutes of `scheduledAtUtc` |
| 4 | Publish attempts in the month; only `internal` and `unknown` error categories count as failures |
| 5 | Incoming inbox messages: time stored minus time sent on the network (p95). Backfilled or polled messages raise it |
| 6 | BullMQ per-minute completed/failed metrics from the worker (kept 5 weeks), all queues |
| 7 | Ops console → SLA report |
| 8–9 | The quarterly restore drill |

## Review

Monthly: the engineering lead reviews each SLO, records it, and opens actions for any that missed. Yearly: revisit the objectives.
