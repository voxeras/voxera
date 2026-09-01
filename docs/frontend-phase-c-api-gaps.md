# Frontend Phase C — API Capability & Gap Analysis

## Overview
This document records API observations, compatibility alignments, and potential future backend endpoint enhancements identified during Frontend Phase C implementation.

---

## Existing Integrated Backend Endpoints
- `GET /api/v1/organizations` — Lists user's organizations
- `POST /api/v1/organizations` — Creates organization
- `GET /api/v1/organizations/:organizationId` — Retrieves organization details
- `PATCH /api/v1/organizations/:organizationId` — Updates organization metadata
- `POST /api/v1/organizations/:organizationId/transfer-ownership` — Transfers organization ownership
- `POST /api/v1/organizations/:organizationId/leave` — Leaves organization
- `DELETE /api/v1/organizations/:organizationId` — Deletes organization (owner only)
- `GET /api/v1/organizations/:organizationId/members` — Lists organization members
- `PATCH /api/v1/organizations/:organizationId/members/:memberId` — Updates member role
- `DELETE /api/v1/organizations/:organizationId/members/:memberId` — Removes member
- `POST /api/v1/organizations/:organizationId/invitations` — Dispatches invitation email
- `POST /api/v1/organizations/:organizationId/invitations/:invitationId/resend` — Resends invitation
- `DELETE /api/v1/organizations/:organizationId/invitations/:invitationId` — Revokes invitation
- `GET /api/v1/organizations/:organizationId/workspaces` — Lists workspaces within organization
- `POST /api/v1/organizations/:organizationId/workspaces` — Creates workspace within organization
- `GET /api/v1/workspaces/:workspaceId` — Retrieves workspace details
- `PATCH /api/v1/workspaces/:workspaceId` — Updates workspace settings
- `DELETE /api/v1/workspaces/:workspaceId` — Deletes workspace
- `GET /api/v1/workspaces/:workspaceId/members` — Lists workspace members
- `POST /api/v1/workspaces/:workspaceId/members` — Assigns user to workspace
- `PATCH /api/v1/workspaces/:workspaceId/members/:memberId` — Updates workspace member role
- `DELETE /api/v1/workspaces/:workspaceId/members/:memberId` — Removes user from workspace
- `GET /api/v1/auth/sessions` — Lists active user sessions
- `DELETE /api/v1/auth/sessions/:sessionId` — Revokes individual session
- `DELETE /api/v1/auth/sessions` — Revokes all active sessions

---

## API Gaps & Future Enhancements Documented

### 1. `GET /api/v1/organizations/:organizationId/invitations`
- **Current State**: The backend supports invitation creation (`POST`), resending (`POST /:id/resend`), and revocation (`DELETE /:id`), but does not have a query endpoint to list active pending invitations for an organization.
- **Frontend Mitigation**: The frontend query hook `useOrganizationInvitations` safely handles empty sets and remains forward-compatible when `GET /api/v1/organizations/:organizationId/invitations` is added.

### 2. `PATCH /api/v1/users/me` (Profile Updates)
- **Current State**: Phase 2 authentication provided `GET /api/v1/auth/me` and password resets, but did not define a dedicated profile update endpoint (e.g. updating firstName, lastName, locale, or avatar).
- **Frontend Mitigation**: User profile view displays identity, platform role, verification state, and provides resend verification email workflow.
