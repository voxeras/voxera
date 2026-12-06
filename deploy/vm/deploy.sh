#!/usr/bin/env bash
# Deploy or update the backend on the server: pull the latest code, rebuild the image, restart
# what changed, and wait until the API reports healthy.
#
#   bash deploy/vm/deploy.sh            # deploys the checked-out branch (main by default)
#   BRANCH=staging bash deploy/vm/deploy.sh
set -euo pipefail

cd "$(dirname "$0")"
BRANCH="${BRANCH:-main}"

if [ ! -f .env ]; then
  echo "deploy/vm/.env is missing: cp env.example .env and fill it in." >&2
  exit 1
fi
for key in API_DOMAIN MONGODB_URI JWT_SECRET ENCRYPTION_KEYS STAFF_JWT_SECRET STAFF_ENCRYPTION_KEY; do
  if ! grep -qE "^${key}=.+" .env; then
    echo "deploy/vm/.env: $key is empty." >&2
    exit 1
  fi
done

echo "== Updating code ($BRANCH)"
git fetch --quiet origin "$BRANCH"
git checkout --quiet "$BRANCH"
git pull --quiet --ff-only origin "$BRANCH"
echo "   at $(git log --oneline -1)"

echo "== Building"
docker compose build

echo "== Starting"
docker compose up -d --remove-orphans

echo "== Waiting for the API"
for i in $(seq 1 60); do
  if docker compose exec -T api curl -fsS http://localhost:4000/health/live >/dev/null 2>&1; then
    echo "   API is healthy."
    docker compose ps
    docker image prune -f >/dev/null
    exit 0
  fi
  sleep 5
done

echo "The API did not become healthy in 5 minutes. Recent logs:" >&2
docker compose logs --tail 80 api >&2
exit 1
