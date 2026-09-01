# Security Hardening & Isolation Guide

## 1. HTTP Header Hardening (Helmet)
- **Content Security Policy (CSP)**: Strict default-src restriction with explicit connect/img domains.
- **HSTS**: `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` in production.
- **Clickjacking Defense**: `X-Frame-Options: SAMEORIGIN` / `frame-ancestors 'none'`.
- **MIME Sniffing**: `X-Content-Type-Options: nosniff`.

## 2. Platform Admin Isolation
- Dedicated `platform_admin` role checked via `requirePlatformAdmin` middleware.
- Platform administration routes (`/api/v1/admin/*` and `/app/admin/*`) are completely decoupled from tenant RBAC.
- Org owners and members cannot access or query internal metrics, DLQ, or runtime configurations.

## 3. Secret Protection & Zero-Exposure Policy
- Passwords, tokens, encryption keys, and third-party secrets are recursively redacted via `@voxera/observability` before serialization in logs, metrics, or error stacks.
