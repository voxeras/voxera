# Business continuity and disaster recovery policy

**Version:** 0.1 (draft) · **Owner:** Engineering lead · **Approver:** Founder

## 1. Objectives

| Objective | Target |
|---|---|
| Availability (production web and API) | 99.9% a month ([SLOs](../slos.md)) |
| Recovery point objective (RPO) | 15 minutes of data at most |
| Recovery time objective (RTO) | 1 hour to restore API and background processing |

## 2. Backups

| Data | How | Retention |
|---|---|---|
| MongoDB (all customer and system data) | MongoDB Atlas continuous cloud backup with point-in-time restore | Restore window of at least 7 days, daily snapshots kept 30 days. Checked by `node scripts/dr/check-backups.mjs` (read-only; run quarterly with the restore drill). ⬜ First run on production |
| Media files (S3) | Bucket versioning and cross-region replication, checked by the same script. ⬜ Turn on replication on production | 30 days of previous versions |
| Redis | Queues and caches only; rebuilt from MongoDB, no backup needed | — |
| Configuration | Render blueprints and code in Git; environment variables documented in `.env.example` and the blueprints | Git history |
| Secrets | Password manager; encryption keys (`ENCRYPTION_KEYS`, `VENDOR_SECRETS_KEY`, `STAFF_ENCRYPTION_KEY`) stored separately from backups | — |

**Losing an encryption key makes the encrypted data unreadable**, so each key is stored in the password manager with at least two people able to recover it.

## 3. Restore testing

- Run the restore drill (`scripts/dr/restore-drill.mjs`, see [disaster recovery](../../disaster-recovery.md)) at least **every quarter**, restoring a real Atlas snapshot into a scratch cluster, and record the result.
- First drill on development data: passed 2026-11-29. ⬜ First drill from a production snapshot: when staging exists (A3).

## 4. Scenarios

| Scenario | Response |
|---|---|
| Render region or service outage | Follow the [runbook](../../runbooks/incident-response.md); if prolonged, redeploy from the blueprints into another region with the same environment variables |
| Database corruption or bad deploy that damaged data | Point-in-time restore into a new cluster, switch `MONGODB_URI`, replay what's needed |
| Redis loss | Restart; queued jobs are re-created by the scheduler and the outbox |
| A network (Meta, X…) or vendor outage | Not ours to fix: vendor fallback order in admin → Vendors, status page note, retry when back |
| Loss of a key person | Runbooks, this documentation and shared password-manager access let another engineer operate the system |

## 5. Review

Review this policy every year and after any SEV-1 caused by an outage.
