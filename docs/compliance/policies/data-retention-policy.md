# Data retention and deletion policy

**Version:** 0.1 (draft) · **Owner:** Engineering lead · **Approver:** Founder · **Technical detail:** [data-retention.md](../../data-retention.md)

## 1. Principle

Keep data only as long as it's needed to provide the service, meet the law, or resolve disputes; then delete it. Legal holds override deletion.

## 2. Retention periods

| Data | Kept | How it's removed |
|---|---|---|
| Customer content, inbox, contacts, analytics | While the organization is active | Organization deletion (below) |
| Audit logs | 365 days | Scheduled purge |
| Webhook events | 30 days | Scheduled purge |
| Notifications | 90 days | Scheduled purge |
| Failed background jobs | 14 days | Scheduled purge |
| Raw analytics | 180 days | Scheduled purge |
| Yelp review excerpts | 24 hours (Yelp's terms) | Purged after each sync |
| Creator profiles from Modash | 30 days | Database TTL index |
| Vendor search caches | 15 minutes to 24 hours | Cache expiry |
| Billing records and invoices | As long as tax law requires | Kept after account deletion |
| Backups | Per the [continuity policy](business-continuity-policy.md) | Expire with the backup |

## 3. Deletion on request

- **Account deletion:** self-serve in Settings → Privacy and data; 30-day grace period (cancellable), then the profile is anonymized, sessions are revoked and the person is removed from every organization (ownership passes to an admin, or a sole-member organization is deleted too). An hourly job runs it.
- **Organization deletion:** access stops at once; after 30 days workspaces, posts, media, connected accounts, inbox and analytics are deleted permanently; billing records are kept.
- **Data export:** self-serve ZIP of personal data and content, available for 7 days.
- **Meta data deletion requests:** the Meta data-deletion callback deletes tokens, connected pages and profiles and their inbox data, and returns a confirmation code the person can check on `/data-deletion`.
- **Disconnecting a review site or social account** removes its synced data.

## 4. Legal holds

When an organization or record is under a legal hold (Settings → Legal holds), scheduled purges skip it until the hold is released. Holds are created and released only by an organization owner or by the founder for Voxera's own matters.

## 5. Vendors

Vendors must delete our data when the contract ends ([vendor management policy](vendor-management-policy.md)).
