# Frontend Phase C — Organization Management, Team Administration, Security & Settings

## Overview
Frontend Phase C delivers the complete administrative and tenant management suite for the Voxera multi-tenant enterprise social media management SaaS platform.

---

## Implemented Modules & Features

### 1. Organization Lifecycle Management
- **Routes**:
  - `/app/organizations`: Grid view of all accessible user organizations with active badge, workspace and member counters, direct switch action, and "+ New Organization" creation modal.
  - `/app/organizations/[organizationId]`: Comprehensive tabbed overview (Team Members, Workspaces, Invitations, Roles & Permissions, Danger Zone) with quick link to organization settings.
  - `/app/organizations/[organizationId]/settings`: General organization details (name, slug, industry, default timezone, billing email) and typed-confirmation deletion.
- **Key Operations**:
  - Create Organization with automated slug generation and default timezone configuration.
  - Switch active organization with strict query cache isolation (`queryClient.removeQueries`).
  - Transfer Organization ownership to eligible active members.
  - Leave organization and delete organization with safe teardown.

### 2. Workspace Management
- **Routes**:
  - `/app/workspaces`: Grid view of all accessible workspaces within the active organization with brand color chips, timezones, role badges, and switch triggers.
  - `/app/workspaces/[workspaceId]`: Workspace detail with connected social accounts, workspace team assignments, and direct link to settings.
  - `/app/workspaces/[workspaceId]/settings`: Brand accent color picker, name, slug, description, timezone settings, and workspace deletion Danger Zone.
- **Key Operations**:
  - Create Workspace with custom brand color palette.
  - Assign members to workspaces with role definitions (`manager`, `editor`, `contributor`, `analyst`, `viewer`).

### 3. Team Directory & Role Management
- **Routes**:
  - `/app/team`: Member table with real-time text search (name/email), role filter (`owner`, `admin`, `member`), and status filter (`active`, `invited`, `suspended`).
  - Member Detail Drawer: User avatar, metadata, organization role switcher, workspace permission assignment modal, and member removal action.
  - `<RolePermissionMatrix />`: Interactive, searchable matrix visualizing resource-level permissions (`*:*`, `content:*`, `publications:*`, `media:*`, etc.) across all 3 Org roles and 5 Workspace roles defined in `@voxera/constants`.

### 4. Invitations & Onboarding
- **Routes**:
  - `/app/team/invitations`: Pending invitations table with status indicator, expiration timestamp, resend invitation action, and revoke invitation action.
  - Invite Member Modal: Email input with target organization role selection.

### 5. Security & Active Sessions
- **Routes**:
  - `/app/settings/security`: Live inspection of active authenticated sessions, identifying current device, browser, OS, IP address, and last activity timestamp.
  - Actions: Individual session revocation and "Revoke All Sessions" with instant client cache wipe, auth reset, and redirect to login.

### 6. User Profile & Preferences
- **Routes**:
  - `/app/settings/profile`: User avatar, email, verification status badge, and resend verification email trigger.
  - `/app/settings/preferences`: Visual theme switcher (System/Light/Dark), Interface Density (Comfortable/Compact), Default Landing View, and Default Calendar View persisted to local storage.

---

## Tenant Safety Invariants
1. **Strict Cache Isolation**: Switching organizations or workspaces immediately removes previous tenant-scoped queries (`queryClient.removeQueries({ queryKey: ['organizations', prevOrgId] })`) to prevent any cross-tenant data leakage.
2. **Authoritative Backend Validation**: UI provides granular client-side permission checks via `<Can>` and `usePermission()`, while all operations remain strictly validated and enforced on the backend.
