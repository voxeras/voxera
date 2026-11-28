# Network App Review Kit (Phase 0 · G1)

**Purpose:** everything needed to submit Voxera for Meta, TikTok, LinkedIn, X and Google reviews. Reviews take 4–12 weeks, so submit as soon as production is live.
**Owner:** founder (submission) + 1 engineer (screencasts, test accounts).

## 1. Before submitting: must be true on production

| Item | Where | Status |
|---|---|---|
| Public Privacy Policy | `https://<web>/privacy` | ✅ built. Set `NEXT_PUBLIC_LEGAL_*` first; unset values show as `[placeholders]` |
| Public Terms of Service | `https://<web>/terms` | ✅ built |
| Data deletion instructions page | `https://<web>/data-deletion` | ✅ built, with confirmation-code lookup |
| Meta data deletion callback | `https://<api>/api/v1/meta/data-deletion` | ✅ built: verifies `signed_request`, deletes tokens, inbox and profile data, returns `{url, confirmation_code}` |
| Meta deauthorize callback | `https://<api>/api/v1/meta/deauthorize` | ✅ built: drops tokens, disconnects accounts |
| In-app account deletion and export | Settings → Privacy and data | ✅ built. Deletions actually execute (hourly job, 30-day grace) |
| Google API Limited Use statement | in Privacy Policy §2 | ✅ |
| App icon (1024×1024), business email on own domain, business verification | Meta Business Manager | ⬜ you |
| Legal review of Privacy and Terms text | counsel | ⬜ you: the text is a solid draft, not legal advice |
| Production domain with HTTPS, and redirect URIs registered with each network | DNS / network dashboards | ⬜ you |

## 2. Meta (Facebook, Instagram, Threads)

**Dashboard settings** (App → Settings → Basic):
- Privacy Policy URL, Terms URL, and Data Deletion: choose *Data deletion callback URL* → `https://<api>/api/v1/meta/data-deletion`.
- Facebook Login → Settings → *Deauthorize callback URL* → `https://<api>/api/v1/meta/deauthorize`.
- Valid OAuth redirect URIs: `https://<api>/api/v1/social/{meta,facebook,instagram,threads}/callback`.
- Set `META_CLIENT_SECRET` (and `INSTAGRAM_CLIENT_SECRET` if Instagram Login is a separate app) on the API. The callbacks reject everything until a secret is set.

**Permissions to request, and the feature each one powers** (taken from the adapter):

| Permission | Used for | Screencast must show |
|---|---|---|
| `pages_show_list` | List the user's Pages to connect | Connect flow → Page picker |
| `pages_manage_posts` | Publish and schedule Page posts | Compose → schedule → post appears on Page |
| `pages_read_engagement`, `pages_read_user_content` | Comments, reactions and post metrics in Inbox and Analytics | Inbox shows Page comments; Analytics shows post metrics |
| `pages_manage_engagement` | Reply to, hide and like comments from Inbox | Reply from Inbox → reply appears on Facebook |
| `pages_manage_metadata` | Subscribe the Page to webhooks for real-time comments and messages | New comment arrives in Inbox without refresh |
| `pages_messaging` | Read and answer Messenger conversations in Inbox | Send a Messenger message → reply from Inbox |
| `instagram_basic` | Show the linked IG professional account | Account card with IG username |
| `instagram_content_publish` | Publish IG feed posts, reels and stories | Compose → IG post published |
| `instagram_manage_comments` | IG comments in Inbox, reply | Reply to an IG comment from Inbox |
| `instagram_manage_insights` | IG analytics | Analytics → IG account metrics |
| `instagram_manage_messages` | IG DMs in Inbox | DM arrives → reply from Inbox |
| `threads_basic`, `threads_content_publish`, `threads_manage_replies`, `threads_read_replies`, `threads_manage_insights` | Threads publishing, replies and insights | Same pattern for Threads |
| `ads_management`, `ads_read` *(later, for G7 boosting)* | Boost posts | Submit separately when G7 ships |

**Test user for reviewers:** create a Voxera account `meta-review@<your-domain>` on production with a Business plan. Pre-connect a test Page and IG account, and put the login in the review notes. Don't use real customer data.

**Screencast script** (one per permission group, 1–3 min, English captions, no cuts in the OAuth step):
1. Sign in to Voxera → Settings → Social accounts → *Connect Facebook*.
2. Show the Meta consent screen listing the permissions → approve → pick the Page.
3. Compose → write post → select Page → *Publish now* → open the Page in a new tab and show the post.
4. Post a comment on the Page from a second account → Voxera Inbox shows it → reply → show the reply on Facebook.
5. Analytics → the Page's metrics.
6. Remove Voxera from Facebook settings → *Settings → Apps and websites* → show the Data deletion page with the confirmation code status.

## 3. TikTok (Content Posting API audit)

- Scopes: `user.info.basic`, `user.info.profile`, `video.upload`, `video.publish`, `video.list`.
- ✅ Compose shows what TikTok's Content Sharing Guidelines require:
  - the creator's nickname and avatar (from `creator_info`);
  - a visibility picker with no default, offering only the creator's allowed levels;
  - comment, duet and stitch toggles, unticked by default and disabled where the creator has turned them off;
  - a content-disclosure switch with "Your brand" and "Branded content" (branded content can't be private);
  - the Music Usage and Branded Content Policy consent line;
  - a "may take a few minutes" notice.
- ✅ The adapter sends exactly those choices; nothing is hardcoded. Until the audit passes, TikTok only allows "Only me", and Voxera explains that if someone picks another option.
- Posts with no visibility choice (scheduled before this change, or from RSS, CSV import and advocacy) go out as "Only me", as before. Nothing is made public without the creator choosing it in Compose.
- Screencast: connect TikTok, then Compose with a video, then show each control, then post, then show the video on the profile.

## 4. LinkedIn (Community Management API)

- Before approval, Voxera requests only member scopes (`openid profile email w_member_social`), so personal-profile posting works.
- ⬜ After LinkedIn approves Community Management API access, set `LINKEDIN_ORGANIZATION_ACCESS=true` on the API. Voxera then also requests `w_organization_social`, `r_organization_social` and `rw_organization_admin`, and finds the Pages the person administers, with their real names and logos. Existing LinkedIn connections must reconnect to grant the new scopes.
- Application needs: a LinkedIn Page for Voxera, the legal entity, the privacy policy URL, and a use-case description ("social media management for businesses: scheduling, publishing and analytics for company Pages").

## 5. X (Twitter)

- Scopes: `tweet.read`, `tweet.write`, `users.read`, `offline.access`.
- No review, but the **Free tier only allows ~500 posts per month** across all customers. ⬜ Leadership decision 3: buy the Basic or Pro tier before launch.

## 6. Google (YouTube + Business Profile): OAuth verification

- Scopes: `youtube.upload`, `youtube.readonly` (sensitive) and `business.manage` (sensitive).
- Needs: domain verified in Search Console, the privacy policy on the same domain with the Limited Use statement (done), the app homepage linking to the privacy policy (done: footer), and a demo video showing each scope in use with the OAuth consent screen and client ID visible.
- Business Profile API access also needs the separate GBP API access request form.

## 7. Pinterest, Reddit, Threads, TikTok sandbox, Bluesky, Mastodon

- **Pinterest:** apply for Standard access once trial access works. Scopes: `boards:read/write`, `pins:read/write`, `user_accounts:read`.
- **Reddit:** register the app as a script or web app and follow the API terms; commercial use needs Reddit's approval.
- **Bluesky and Mastodon:** no review.

## 8. Submission tracker

| Network | Submitted | Status | Notes |
|---|---|---|---|
| Meta | ⬜ | | |
| TikTok | ⬜ | | |
| LinkedIn CMA | ⬜ | | Needs the scope change above |
| Google OAuth | ⬜ | | |
| GBP API access | ⬜ | | |
| Pinterest Standard | ⬜ | | |
| X paid tier | ⬜ | | Leadership decision |
