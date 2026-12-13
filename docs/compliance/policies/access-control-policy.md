# Access control policy

**Version:** 0.1 (draft) · **Owner:** Engineering lead · **Approver:** Founder

## 1. Principles

Least privilege, named accounts (no shared logins), 2FA everywhere it's offered, and access removed the same day someone leaves or changes role.

## 2. Staff access to Voxera's consoles

The admin console (engineering, finance) and the ops console (support, sales, finance) use staff accounts separate from customer accounts (`packages/staff-auth`).

| Control | How it works today |
|---|---|
| Roles | `superadmin`, `engineer`, `finance`, `support`, `sales`; each console and route checks the role (`requireRole`). Finance sees only Vendors in the admin console; sales and support can't open it. |
| 2FA | Required for every staff account: TOTP set up at first sign-in. `STAFF_REQUIRE_2FA=false` is refused in production. |
| Lockout | 5 failed sign-ins lock the account for 15 minutes. |
| Sessions | 15-minute access tokens, 12-hour refresh tokens; disabling an account or changing its roles takes effect on the next request. |
| Audit | Every staff action is written to the staff audit log. |
| Paid vendor changes | Switching on a paid vendor and raising its budget need a second person (two-person rule). |

## 3. Customer data access

Staff don't browse customer data. Support looks at a customer's account only to work an ops ticket, through the ops console, and the access is logged. Production database access is limited to the engineering lead and named on-call engineers.

## 4. Infrastructure accounts

| System | Who | Requirements |
|---|---|---|
| GitHub | Engineers | 2FA; changes to `main` only through pull requests (⬜ branch protection: needs GitHub Pro/Team, task A2) |
| Render, Vercel | Engineering lead, on-call | 2FA; separate staging project (⬜ A3) |
| MongoDB Atlas | Engineering lead | 2FA; database users per service with least privilege; IP access list |
| AWS (S3) | Engineering lead | 2FA on root (root not used day to day); IAM user per service, bucket-scoped |
| Stripe, Razorpay | Founder, finance | 2FA; test and live keys kept apart |
| Network developer apps (Meta, Google, LinkedIn, TikTok, X) | Founder, engineering lead | 2FA; app secrets only in Render environment variables or the admin console (encrypted) |

## 5. Joiners, movers and leavers

- **Joining:** the engineering lead creates accounts on the first day with the role's minimum access (`staff:create` script for staff accounts); the person sets up 2FA.
- **Moving:** access for the old role is removed when the new role starts.
- **Leaving:** all accounts are disabled the same day (staff accounts, Google Workspace, GitHub, Render, Atlas, AWS, vendor portals); shared secrets they could see are rotated within 7 days.

## 6. Access reviews

Every quarter the engineering lead exports the staff access review (admin console → Staff → Access review export), checks each account and role with the founder, removes anything not needed, and records the review (date, reviewer, changes) in the compliance platform.

## 7. Customer-side controls we offer

Organization roles (owner, admin, member) and workspace roles (manager, editor, contributor, analyst, viewer); SSO (SAML/OIDC) with enforced SSO; SCIM provisioning; IP allowlists; session limits; MFA enforcement; API key restrictions (Settings → Security policies).
