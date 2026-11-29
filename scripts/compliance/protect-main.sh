#!/usr/bin/env bash
# Protects the main branch (SOC 2: change management). Needs repo admin rights in `gh`.
#   REVIEWS=1 ENFORCE_ADMINS=false scripts/compliance/protect-main.sh
# - CI ("Typecheck, lint, test, build" and "Dependency and secret scan") must pass before merging.
# - REVIEWS approvals required (default 1). With one engineer, keep ENFORCE_ADMINS=false so an
#   admin can still merge in an emergency; every such merge shows in GitHub's audit log.
# - No force pushes or branch deletion.
set -euo pipefail
REPO="${REPO:-$(gh repo view --json nameWithOwner -q .nameWithOwner)}"
REVIEWS="${REVIEWS:-1}"
ENFORCE_ADMINS="${ENFORCE_ADMINS:-false}"

gh api -X PUT "repos/${REPO}/branches/main/protection" \
  -H "Accept: application/vnd.github+json" \
  --input - <<JSON
{
  "required_status_checks": { "strict": true, "contexts": ["Typecheck, lint, test, build", "Dependency and secret scan"] },
  "enforce_admins": ${ENFORCE_ADMINS},
  "required_pull_request_reviews": { "required_approving_review_count": ${REVIEWS}, "dismiss_stale_reviews": true },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "required_conversation_resolution": true
}
JSON
echo "main is protected on ${REPO}: ${REVIEWS} review(s), CI required, no force pushes."
