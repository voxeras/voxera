# Secure development and change management policy

**Version:** 0.1 (draft) · **Owner:** Engineering lead · **Approver:** Founder

## 1. Scope

Every change to Voxera's code, infrastructure configuration (Render blueprints, environment variables, Vercel settings) and vendor configuration (admin console → Vendors).

## 2. Code changes

| Step | Requirement | Evidence |
|---|---|---|
| Branch | Work happens on a branch, never directly on `main` | Git history |
| Pull request | Uses the PR template: what and why, risk checklist (auth, billing, customer data, migrations, vendors), how it was tested, rollback | `.github/pull_request_template.md` |
| Review | At least one approval from someone other than the author before merging | ⬜ Enforced by branch protection (A2, needs GitHub Pro/Team); until then, reviews are recorded on the PR |
| Automated checks | Typecheck, lint, all tests and builds ("Typecheck, lint, test, build"); dependency audit gate and Gitleaks secret scan ("Dependency and secret scan") must pass | `.github/workflows/ci.yml` |
| Mobile | Maestro end-to-end flows on Android and iOS for mobile changes | `.github/workflows/mobile-e2e.yml` |
| Dependencies | Dependabot opens updates weekly; high and critical advisories must be fixed within 30 and 7 days, or listed with a fix-by date and reason in `security/audit-allowlist.json` | `scripts/security/audit-check.mjs` |
| Secrets | Never in code; Gitleaks fails the build if one is committed | `.gitleaks.toml` |

## 3. Deployment

- Production deploys from `main` (Render, Vercel). Staging deploys from `staging` (⬜ A3).
- Database changes are backward compatible (new fields optional) so a deploy can be rolled back by redeploying the previous commit.
- After each production deploy, run `scripts/staging/check-staging.mjs` against production.
- Emergency fixes may skip the second review only during a declared SEV-1 incident; the fix gets a review within one working day and is noted in the incident review.

## 4. Configuration and vendor changes

- Environment variables are changed only in Render/Vercel by the engineering lead; the change is noted in the deploy log or PR.
- Vendor switches, schedules, keys and budgets change only through the admin console, which records who changed what (vendor History tab); paid vendors and budget increases need a second approver.

## 5. Secure development

- Input validation on every API route (zod schemas), tenant scoping on every query, rate limits per user and per organization.
- Known risky areas (authentication, billing, webhooks, file uploads, tenant isolation) get a test for every fix.
- Security findings (pen test, dependency audit, bug reports) are tracked as issues with a severity and a due date matching the timelines above.
