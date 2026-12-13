# Information security policy

**Version:** 0.1 (draft) · **Owner:** Founder · **Applies to:** everyone who works on or with Voxera (employees, contractors), and every system that stores or processes customer data.

## 1. Purpose

Protect the confidentiality, integrity and availability of customer data and of the Voxera service, and meet our commitments to customers (terms, DPA, Enterprise SLA) and to law (India's DPDP Act 2023, GDPR for EU customers).

## 2. Roles

| Role | Responsibility |
|---|---|
| Founder (security owner) | Approves policies and risk decisions; owns this policy; reviews security at least quarterly |
| Engineering lead | Runs the controls in the access control, change management, incident response and continuity policies |
| Finance | Vendor contracts and bills; second approver for paid vendors and budget increases (admin console two-person rule) |
| Everyone | Follow these policies, complete security training on joining and yearly, report incidents and suspicious activity at once |

## 3. Data classification

| Class | Examples | Rules |
|---|---|---|
| **Restricted** | Network access tokens, API keys, vendor keys, passwords, 2FA secrets, payment identifiers | Encrypted at rest (AES-256-GCM via the key service, `ENCRYPTION_KEYS`, `VENDOR_SECRETS_KEY`, `STAFF_ENCRYPTION_KEY`); never logged, never shown after creation, never in source control (Gitleaks scan in CI) |
| **Confidential** | Customer content, inbox messages, contacts, analytics, invoices | Tenant-isolated (every query scoped to the organization; checked by `tenant-isolation-check.ts`); access only for support with a ticket |
| **Internal** | Code, roadmap, runbooks | Company accounts only |
| **Public** | Marketing site, help center, status page, legal pages | — |

## 4. Core controls

- **Access:** least privilege, SSO/2FA, quarterly access reviews ([access control policy](access-control-policy.md)).
- **Encryption:** TLS in transit everywhere (HSTS on the API); encryption at rest for restricted data (above) and by the providers (MongoDB Atlas, S3, Render).
- **Secure development:** reviewed pull requests, CI tests, dependency and secret scanning ([change management policy](change-management-policy.md)).
- **Logging and monitoring:** structured logs; audit log for customer actions (hash-chained, verifiable in Settings → Compliance); staff audit log for admin and ops console actions; health monitor every minute with Slack alerts; public status page.
- **Incidents:** [incident response policy](incident-response-policy.md) and [runbook](../../runbooks/incident-response.md).
- **Continuity:** backups, restore drills, RTO 1 hour, RPO 15 minutes ([business continuity policy](business-continuity-policy.md)).
- **Vendors:** due diligence and a register ([vendor management policy](vendor-management-policy.md)).
- **Data lifecycle:** retention, export and deletion ([data retention policy](data-retention-policy.md)).

## 5. Devices and accounts

- Work happens on devices with full-disk encryption, a screen lock of 5 minutes or less, and automatic OS updates. ⬜ *Device management through the compliance platform agent (task D1).*
- Company accounts (Google Workspace, GitHub, Render, MongoDB Atlas, AWS, Vercel) use 2FA. Personal accounts are not used for company systems.
- Passwords live in the company password manager.

## 6. Risk management

Risks are recorded in the compliance platform's risk register (⬜ D1), rated by likelihood and impact, reviewed quarterly by the founder, and each high risk has an owner and a treatment.

## 7. Training and acknowledgement

Everyone completes security awareness training and acknowledges these policies when they join and every 12 months (tracked in the compliance platform).

## 8. Exceptions and enforcement

Exceptions need the founder's written approval, a reason, an expiry date and a compensating control (for example, the dependency audit allowlist in `security/audit-allowlist.json`, which records a fix-by date for every accepted advisory). Breaking these policies can lead to access removal and disciplinary action.
