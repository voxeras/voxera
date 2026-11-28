# Load tests (k6)

Targets from the reliability plan (G12): keep **p95 < 500 ms** for API reads, acknowledge webhooks in **p95 < 250 ms**, and keep errors **under 1%**, with no publishing backlog alert from the admin monitor during the run.

**Run against staging only.** The publishing and inbox scripts create real records.

## Setup
```bash
brew install k6
export API_URL=https://<staging-api>
export LOADTEST_EMAIL=loadtest@<your-domain>   # a staging user with a Business plan
export LOADTEST_PASSWORD=...                    # from your secret store, not the shell history
export ORG_ID=... WORKSPACE_ID=...
```

| Script | What it checks | Extra settings |
|---|---|---|
| `api-reads.js` | Dashboard reads up to 200 concurrent users | none |
| `publishing.js` | Create and schedule 20 posts per second (`RATE`, `DURATION`) a year out, so nothing publishes | `SANDBOX_ACCOUNT_ID` |
| `inbox-ingest.js` | Signed Meta comment webhooks, up to 300 per second | `META_APP_SECRET`, `PAGE_ID` |

```bash
k6 run api-reads.js
k6 run -e SANDBOX_ACCOUNT_ID=... publishing.js
k6 run -e META_APP_SECRET=... -e PAGE_ID=... inbox-ingest.js
```

## While it runs
Watch the admin console: Platform health, Queues (backlog should drain within a minute after each stage) and Failed jobs. The status page should stay green.

## Clean up
- Scheduled posts from `publishing.js` are content items tagged `loadtest`. Cancel them from Planner, or bulk-cancel with the content tag filter.
- Inbox comments from `inbox-ingest.js` have IDs starting `lt_`. Delete them in the staging database.

## Record results
Add a row per run to the table below with the commit, date, p95/p99, error rate, and anything that broke.

| Date | Commit | Script | p95 | p99 | Errors | Notes |
|---|---|---|---|---|---|---|
