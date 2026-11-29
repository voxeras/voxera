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

- **1** is live today: admin monitor and `/status`.
- **7** is live today: ops console SLA report (CSV export).
- **2–6**: ⬜ add a monthly SLO report job (from request logs, publish job records and the inbox `receivedAt` vs network timestamp). Until then, review Render logs and metrics and admin → Queues each week.
- **8–9**: tested by the quarterly restore drill.

## Review

Monthly: the engineering lead reviews each SLO, records it, and opens actions for any that missed. Yearly: revisit the objectives.
