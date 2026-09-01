# Voxera — Phase 10: Enterprise Scale, Identity, Data Platform & Advanced Intelligence

## Overview

Phase 10 extends Voxera into an enterprise-grade platform capable of supporting Global 2000 organizations, large agencies, and high-throughput social data processing. It introduces single sign-on federation (SAML 2.0 & OIDC), automated identity lifecycle management (SCIM 2.0), fine-grained security policies, normalized high-scale analytics data warehousing, sandboxed custom formula AST evaluation, statistical anomaly detection, competitor intelligence, search infrastructure, multi-region sharding abstractions, and cryptographic immutable audit compliance.

---

## 1. Architecture & Core Packages

Phase 10 adds 4 shared workspace packages to the monorepo:

### 1.1 `@voxera/data-platform`
- **Lexer & Parser (`src/formula/`)**: Tokenizes mathematical expressions and builds an Abstract Syntax Tree (AST) respecting standard mathematical operator precedence (`+`, `-`, `*`, `/`, `^`, parentheses). Enforces a maximum recursion depth of 20 to prevent DoS attacks.
- **Sandboxed Evaluator (`src/formula/evaluator.ts`)**: Evaluates AST node trees safely with zero JavaScript runtime execution (`eval` / `new Function` are strictly avoided). Implements robust division-by-zero protection (`a / 0 = 0` returning finite numbers) and extracts variable identifiers for dependency graphs.
- **Metric Normalizer (`src/normalizer/metric-normalizer.ts`)**: Transforms platform-specific social telemetry (Instagram, Facebook, LinkedIn, Twitter, YouTube, TikTok) into unified normalized `SocialMetricSnapshot` documents with aggregate formulas.

### 1.2 `@voxera/search`
- **Search Abstraction (`src/types.ts`)**: Standard interfaces for document indexing (`SearchDocument`), faceted search queries (`SearchQuery`), and results (`SearchResult`).
- **`MongoSearchProvider` (`src/providers/mongo-search.provider.ts`)**: Multi-tenant search provider supporting exact and fuzzy text matching, facet aggregation across resource types (`content`, `media`, `publication`, `conversation`, `report`, `automation`, `audit_log`), tags, providers, and pagination.

### 1.3 `@voxera/platform`
- **Region Resolver (`src/regions/region-resolver.ts`)**: Manages tenant data residency policies, regional endpoint resolution (`us-east`, `us-west`, `eu-west`, `ap-south`), and automatic cross-region failover discovery.
- **Tenant Shard Resolver (`src/sharding/tenant-shard-resolver.ts`)**: Consistent hashing database shard router supporting `single`, `hash`, `region`, and `dedicated` sharding strategies with tenant isolation.

### 1.4 `@voxera/cache`
- **Hierarchical Key Factory (`src/key-factory.ts`)**: Generates structured cache keys in the format `voxera:v1:{region}:{organizationId}:{workspaceId}:{entity}:{id}`.
- **Tenant Cache (`src/tenant-cache.ts`)**: Tenant-isolated cache wrapper with Single-Flight mutex locks to prevent cold cache stampedes across concurrent requests.

---

## 2. Enterprise Identity & SCIM 2.0 Protocol

### 2.1 Enterprise SSO (SAML 2.0 & OIDC)
- **Configuration & AES-256-GCM Encryption**: Identity Provider endpoints, entity IDs, X.509 PEM certificates, and OIDC client secrets are encrypted at rest with AES-256-GCM (`AesGcmEncryptionService`).
- **PKCE & State Protection**: Login initiation generates cryptographic state tokens, nonces, and SHA-256 PKCE code challenges (`code_challenge = BASE64URL(SHA256(verifier))`).
- **Just-In-Time (JIT) Provisioning**: Verified IdP assertions dynamically provision organization members with configurable claim mappings (`email`, `firstName`, `lastName`).
- **Verified Domains**: Domain ownership is verified via DNS TXT records (`_voxera-challenge.{domain}`) to prevent tenant collision and enforce mandatory SSO.

### 2.2 SCIM 2.0 Automated User Provisioning (`/scim/v2/Users`)
- Implements RFC 7643 & RFC 7644 SCIM 2.0 User schemas (`urn:ietf:params:scim:schemas:core:2.0:User`).
- **Endpoints**:
  - `GET /scim/v2/Users`: Paginated ListResponse of provisioned organization users.
  - `POST /scim/v2/Users`: Provision user into organization.
  - `GET /scim/v2/Users/:id`: Retrieve user SCIM resource.
  - `PATCH /scim/v2/Users/:id`: Update user attributes or deactivate status (`{ op: "replace", value: { active: false } }`).
  - `PUT /scim/v2/Users/:id`: Replace user attributes.
  - `DELETE /scim/v2/Users/:id`: Deprovision user and suspend membership.
- **Bearer Token Security**: SCIM provisioning tokens are hashed with SHA-256 and stored as hashes; plaintext tokens are returned only once upon generation.

---

## 3. Enterprise Security Policies

- **IP Allowlist (CIDR Subnets)**: Validates incoming client IP against IPv4 and IPv6 CIDR blocks (e.g. `192.168.1.0/24`, `10.0.0.1`, `203.0.113.5`) via `requireAllowedIp` middleware with trusted proxy header parsing (`X-Forwarded-For`).
- **Session Lifetimes & Idle Timeouts**: Organization-configurable max session age and idle timeouts. Tightening policy triggers mass revocation of non-compliant active sessions in `SessionModel`.
- **Governance Controls**: Multi-factor authentication (MFA) enforcement, restricted API key generation, and third-party marketplace restrictions.

---

## 4. Advanced Analytics & Anomaly Detection

- **Custom Dashboards**: Drag-and-drop customizable multi-widget views supporting 10 widget types (`metric_card`, `time_series_chart`, `bar_chart`, `pie_chart`, `data_table`, `leaderboard`, `growth_chart`, `heatmap`, `comparison_widget`).
- **Custom Metric Formulas**: Sandboxed mathematical formulas evaluated in real-time (e.g. `((likes + comments + shares) / reach) * 100`).
- **Statistical Anomaly Detection**: Calculates rolling mean ($\mu$), variance, and standard deviation ($\sigma$) across metric series. Detects outliers where $|Z| \ge \text{threshold}$ ($Z = \frac{x - \mu}{\sigma}$) and flags severity (`info`, `warning`, `critical`).
- **Competitor Benchmarking**: Public profile cadence, follower velocity, and engagement comparison using compliant platform APIs.

---

## 5. Compliance, Legal Holds & Immutable Audit Chain

### 5.1 Legal Holds
- Authorizes organization compliance officers to place legal preservation holds on scoped data (by user, workspace, content item, or resource type).
- Active legal holds strictly override automatic data retention and GDPR purge workers (`DataPlatformCleanupProcessor` & `DataRetentionCleanupProcessor`).

### 5.2 Cryptographic Audit Chain Verification
- Every audit log event computes a deterministic SHA-256 hash chained to the previous record hash:
  $$\text{RecordHash}_n = \text{SHA-256}(\text{RecordHash}_{n-1} \parallel \text{JSON}(\text{AuditPayload}_n))$$
- `POST /api/v1/audit/verify-integrity` traverses the chain from the genesis block to verify that no log entries have been inserted, modified, or deleted.

---

## 6. Verification & Validation Summary

| Test Suite | Coverage | Result |
| :--- | :--- | :--- |
| `phase10-enterprise-sso.test.ts` | SAML/OIDC configuration, AES encryption, PKCE, JIT provisioning, DNS validation | PASSED |
| `phase10-scim.test.ts` | RFC 7644 SCIM 2.0 User CRUD, bearer auth, deprovisioning | PASSED |
| `phase10-security-policies.test.ts` | CIDR IP allowlisting, trusted proxies, session invalidation | PASSED |
| `phase10-data-platform.test.ts` | Sandboxed AST formula evaluator, div-by-zero protection, metric normalizer | PASSED |
| `phase10-anomaly-detection.test.ts` | Rolling mean, standard deviation, Z-score thresholds | PASSED |
| `phase10-governance-audit.test.ts` | Legal hold retention override, SHA-256 immutable audit chain verification | PASSED |
| `phase10-platform-cache.test.ts` | Multi-region routing, consistent shard hashing, single-flight stampede protection | PASSED |
