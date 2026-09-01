# Data Retention, Privacy & Compliance Guide (GDPR/CCPA)

## Data Retention Policies
Configurable retention lifecycles per resource type:
- `audit_logs`: Default 365 days
- `webhook_events`: Default 30 days
- `notifications`: Default 90 days
- `failed_jobs`: Default 14 days
- `analytics_raw`: Default 180 days

## Legal Holds
When `legalHold: true` is enabled on an organization or resource, automated purging workers will bypass the records to prevent evidence destruction.

## GDPR / CCPA Self-Serve Controls
- **Data Export**: `POST /api/v1/privacy/export` compiles all personal content, history, and analytics into an encrypted downloadable ZIP archive with a 7-day expiration window.
- **Account Deletion**: `POST /api/v1/privacy/delete-request` starts a 30-day grace period during which users can cancel the erasure. Once elapsed, all personal documents and credentials are cryptographically scrubbed.
