# Hootsuite Roles, Permissions & Workspace Management Guide

In Hootsuite, access and security are governed through a **3-tier structural hierarchy**:
1. **Organization Level** (Company / Root Tenant)
2. **Team Level** (Workspaces / Departments / Regional Pods)
3. **Social Network Level** (Granular Channel Permissions)

---

## 1. Organization-Level Roles

| Role | Position | Capabilities & Scope |
| :--- | :--- | :--- |
| **Super Admin** | Account / Billing Owner | • Complete control over the entire Hootsuite account.<br>• Manages plans, billing details, payment methods, and invoices.<br>• Can create, rename, and delete any Team (Workspace).<br>• Can invite, suspend, or delete any user or Admin.<br>• Configures enterprise Single Sign-On (SSO) and inspects audit logs. |
| **Admin** | Department / Operations Lead | • Can create Teams, invite new members to the organization, and link social profiles.<br>• Cannot access billing or delete the root organization. |
| **Member** | Employee / Contributor | • Base organizational user with zero administrative rights.<br>• Can only access the specific Teams and Social Networks an Admin assigns to them. |

---

## 2. Team (Workspace) Roles

When an Organization creates a **Team** (e.g., *"Brand Marketing"*, *"EMEA Support"*, *"PR & Comms"*), members within that team hold one of two roles:

### 1. Team Admin (Workspace Admin)
- Manages member rosters inside that specific team.
- Assigns social accounts to team members.
- Configures individual social account permissions (Advanced, Default, Limited) for members of the team.
- Acts as the primary **Approver** for post drafts submitted by junior contributors.

### 2. Team Member
- Standard collaborator in the team whose publishing and engagement rights are determined by their **Social Network Permissions**.

---

## 3. Social Network Permissions (Channel-Level)

Within a team, access to every specific social media channel (e.g., a specific YouTube channel, Instagram account, or Facebook page) is governed by one of **3 permission tiers**:

```
┌────────────────────────────────────────────────────────────────────────┐
│                   HOOTSUITE SOCIAL ACCOUNT PERMISSIONS                 │
├────────────────────┬─────────────────────────────┬─────────────────────┤
│     ADVANCED       │          DEFAULT            │       LIMITED       │
│  (Channel Admin)   │    (Editor / Publisher)     │    (Contributor)    │
├────────────────────┼─────────────────────────────┼─────────────────────┤
│ • Direct Publish   │ • Direct Publish            │ • Draft Only        │
│ • Schedule Posts   │ • Schedule Posts            │ • Needs Approval    │
│ • Reply in Inbox   │ • Reply in Inbox            │ • View Only         │
│ • Full Analytics   │ • Full Analytics            │ • No Publishing     │
│ • Reconnect Token  │ • Cannot Reconnect Token    │ • Cannot Reconnect  │
│ • Manage Users     │ • Cannot Manage Users       │ • Cannot Manage     │
└────────────────────┴─────────────────────────────┴─────────────────────┘
```

### 1. Advanced (Social Network Admin)
- **Direct Publishing**: Publish and schedule posts directly without requiring review.
- **Token Management**: Re-authenticate or reconnect social networks when credentials or API tokens expire.
- **Approval Authority**: Review, edit, approve, or reject drafts submitted by Limited users.
- **Inbox & Engagement**: Read and reply to comments, mentions, and direct messages in Inbox.
- **Analytics**: Full access to reporting, audience metrics, and ROI benchmarks.
- **User Delegation**: Grant or revoke permissions for other members on that specific account.

### 2. Default (Publisher / Editor)
- **Publishing**: Publish and schedule posts directly without requiring approval.
- **Inbox**: Respond to comments and direct messages in Inbox.
- **Analytics**: View channel performance metrics.
- **Restrictions**: Cannot re-authenticate social tokens, change account settings, or manage user permissions.

### 3. Limited (Contributor / Review-Only)
- **Drafting Only**: Can create post drafts in the Composer and attach media assets.
- **Mandatory Approval**: Clicking "Schedule" or "Post" automatically submits the post into the **Approval Queue**.
- **Monitoring**: Can view feed streams and listening monitors.
- **Restrictions**: Cannot publish live posts, cannot reply to incoming direct messages without approval, cannot view sensitive business analytics, and cannot access account credentials.

---

## 4. How a Team Admin Manages Permissions in Hootsuite

If you are designated as a **Team Admin**, follow this step-by-step workflow to manage users and permissions:

### Step 1: Navigate to Team Management
1. In Hootsuite, click your **Profile Icon** in the bottom-left corner.
2. Select **Manage accounts and teams**.
3. Under your Organization name, click on your **Team (Workspace)**.

### Step 2: Add or Remove Members
1. Click the **Add a member** button.
2. Search for existing organization users by name/email, or type a new email to send an invitation.
3. Under the member's profile, toggle their role to **Team Admin** or **Team Member**.

### Step 3: Assign Social Channels to the Team
1. In the team view, click **Add a social network**.
2. Select the specific social profiles that this team is authorized to access (e.g., enable YouTube and Instagram; leave Corporate X unchecked).

### Step 4: Configure Member Permissions per Social Account
1. Select a social account inside the team view.
2. For each member in the list, choose their permission level from the dropdown:
   - Assign **Advanced** to senior strategists and team leads.
   - Assign **Default** to verified copywriters and content managers.
   - Assign **Limited** to interns, new hires, or external agencies who require review.

### Step 5: Process Draft Approvals
1. When any **Limited** user submits a post, Hootsuite routes it to **Publisher $\rightarrow$ Approvals**.
2. As a Team Admin (or user with Advanced permission), you can:
   - **Approve**: Immediately schedules or publishes the post.
   - **Reject**: Declines and archives the draft.
   - **Edit / Comment**: Modify text/media directly or send feedback to the author for revisions.
