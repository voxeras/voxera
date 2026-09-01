# Voxera Frontend Phases D–J API Gaps & Future Endpoints Contract

This document catalogs the future backend endpoints and API contracts designed and consumed by Frontend Phases D through J.

---

## Phase D: Analytics & Performance Intelligence
- `GET /api/v1/analytics/overview`
  - Parameters: `dateRange` ('7d'|'14d'|'30d'|'90d'|'year'|'all'), `comparison` ('prev_period'|'prev_year'|'none'), `provider` ('all'|'instagram'|'facebook'|'linkedin'|'twitter'|'youtube'|'tiktok'|'pinterest')
  - Response: Total audience, reach, impressions, engagement rate, video views, growth series, channel share of voice, top content leaderboard.
- `GET /api/v1/analytics/social`
  - Parameters: `dateRange`, `provider`
  - Response: Per-channel performance cards, engagement velocity timeline, optimal posting windows.
- `GET /api/v1/analytics/content`
  - Parameters: `dateRange`, `provider`
  - Response: Content type engagement breakdown (standard, reel, carousel, story), top hashtags performance.
- `GET /api/v1/analytics/audience`
  - Parameters: `dateRange`, `provider`
  - Response: Follower growth, age demographics, gender distribution, top geographies, unsupported provider limitations.

---

## Phase E: Unified Inbox & Customer Engagement
- `GET /api/v1/inbox/conversations`
  - Parameters: `status`, `provider`, `priority`, `assignedTo`, `unread`, `search`
  - Response: Paginated list of customer tickets and social DM conversations.
- `GET /api/v1/inbox/conversations/:id/messages`
  - Response: Chronological thread messages including customer DMs, agent replies, and internal notes.
- `POST /api/v1/inbox/conversations/:id/messages`
  - Body: `{ content: string, isInternalNote?: boolean }`
- `PATCH /api/v1/inbox/conversations/:id`
  - Body: `{ status?: string, priority?: string, assignedToId?: string, tags?: string[] }`
- `GET /api/v1/inbox/saved-replies`
  - Response: Saved canned macros with keyboard shortcuts.

---

## Phase F: Notifications & Global Search
- `GET /api/v1/notifications`
  - Parameters: `category`, `unreadOnly`
  - Response: Notification activity feed with deep links.
- `PATCH /api/v1/notifications/:id/read`
- `POST /api/v1/notifications/mark-all-read`
- `GET /api/v1/search`
  - Parameters: `q: string`, `category: string`
  - Response: Unified search matches spanning content items, media files, publications, social accounts, team members, and conversations.

---

## Phase G: Reports & BI
- `GET /api/v1/reports`
- `POST /api/v1/reports`
- `GET /api/v1/reports/:id`
- `PATCH /api/v1/reports/:id`
- `DELETE /api/v1/reports/:id`
- `POST /api/v1/reports/:id/schedule`
  - Body: `{ frequency: string, time: string, recipients: string[], format: string, enabled: boolean }`

---

## Phase H: Automation & Workflow Builder
- `GET /api/v1/automations`
- `POST /api/v1/automations`
- `GET /api/v1/automations/:id`
- `PATCH /api/v1/automations/:id`
- `DELETE /api/v1/automations/:id`
- `GET /api/v1/automations/:id/runs`

---

## Phase I: Social Listening & Alerts
- `GET /api/v1/listening/streams`
- `POST /api/v1/listening/streams`
- `GET /api/v1/listening/streams/:id`
- `GET /api/v1/listening/feed`
  - Parameters: `streamId`, `sentiment`, `provider`
- `GET /api/v1/listening/alerts`
- `POST /api/v1/listening/alerts`

---

## Phase J: AI, Developer & Enterprise Billing
- `POST /api/v1/ai/generate`
- `GET /api/v1/audit-logs`
- `GET /api/v1/integrations`
- `POST /api/v1/integrations/:id/toggle`
- `GET /api/v1/developer/api-keys`
- `POST /api/v1/developer/api-keys`
- `DELETE /api/v1/developer/api-keys/:id`
- `GET /api/v1/developer/webhooks`
- `POST /api/v1/developer/webhooks`
- `DELETE /api/v1/developer/webhooks/:id`
- `GET /api/v1/billing/subscription`
- `GET /api/v1/billing/usage`
- `GET /api/v1/billing/invoices`
