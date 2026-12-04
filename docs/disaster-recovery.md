# Backup & Disaster Recovery Architecture

## Recovery Objectives
- **Recovery Point Objective (RPO)**: < 15 minutes for all relational & MongoDB document data.
- **Recovery Time Objective (RTO)**: < 1 hour for full API and worker processing capability.

## Backup Verification Platform
The `backup_verifications` collection records automated backup verification runs with point-in-time recovery metadata:
- **MongoDB Point-in-Time Recovery (PITR)**: Continuous oplog tailing with hourly snapshots.
- **Redis State Recovery**: Daily snapshot persistence with write-ahead log replay.
- **S3 Media Storage**: Multi-region versioned object buckets with cross-region replication.

## Restore drills (C2)

`scripts/dr/restore-drill.mjs` dumps a database, restores it into a scratch database, checks every collection came back with a consistent document count (collections still being written to during the dump are allowed to land between the before and after counts), times each step against the RTO, and drops the scratch copy.

```bash
node scripts/dr/restore-drill.mjs --source "$MONGODB_URI" --target mongodb://localhost:27017/voxera_restore_drill --report docs/restore-drills.md
```

For a real drill, restore an **Atlas snapshot** into a scratch cluster (Atlas → Backup → Restore → to a new cluster), then point `--source` at that restored cluster and `--target` at a second scratch database with `--allow-remote-target`, so the drill checks the backup itself, not just a fresh dump.

| Date | Source | Collections | Documents | Backup | Dump | Restore | Total | Result |
|---|---|---|---|---|---|---|---|---|
| 2026-11-29 | localhost / voxera_qc (development data) | 110 | 5,636 | 0.1 MB | 0.1s | 11.9s | 12.0s | Pass (development only) |

**Still to do:** run it against a restored Atlas snapshot of production-sized data on staging (postponed with A3), and record the time to bring the API and worker back up on the restored cluster, which is what the 1-hour RTO measures.

## Backup settings check

`node scripts/dr/check-backups.mjs` reads (never changes) the production backup settings and fails if any is below the continuity policy:

| Check | Target |
|---|---|
| Atlas cloud backup | On |
| Atlas point-in-time restore | On (RPO 15 minutes) |
| Atlas restore window | ≥ 7 days |
| Atlas daily snapshot retention | ≥ 30 days |
| S3 versioning | On |
| S3 cross-region replication | On |
| S3 old-version retention | ≥ 30 days |

It needs an Atlas API key with Project Read Only (`ATLAS_PUBLIC_KEY`, `ATLAS_PRIVATE_KEY`, `ATLAS_GROUP_ID`, `ATLAS_CLUSTER`) and AWS credentials allowed to read the bucket's versioning, replication and lifecycle settings (`S3_BUCKET`, `S3_REGION`). Run it each quarter with the restore drill and record the output.
