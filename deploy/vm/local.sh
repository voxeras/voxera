#!/usr/bin/env bash
# Run the whole backend for $0 on this computer, reachable over HTTPS through Cloudflare Tunnel.
# Needs Docker (Docker Desktop on Mac/Windows). See deploy/vm/README.md.
#
#   bash deploy/vm/local.sh up          # start; quick tunnel unless TUNNEL_TOKEN is set in .env
#   bash deploy/vm/local.sh urls        # show the public addresses
#   bash deploy/vm/local.sh status      # containers and health
#   bash deploy/vm/local.sh logs [svc]  # follow logs (api, worker, admin, ops, mongo…)
#   bash deploy/vm/local.sh down        # stop everything (data is kept)
#   bash deploy/vm/local.sh backup      # dump the local database to ~/voxera-backups
#   bash deploy/vm/local.sh check       # recover only if something is down (cheap; for the watcher)
#   bash deploy/vm/local.sh watch-install / watch-remove   # macOS: run "check" every 5 minutes
#   bash deploy/vm/local.sh vercel-sync # push the current API address to Vercel and redeploy
#
# With VERCEL_TOKEN and VERCEL_PROJECT in .env, a new quick-tunnel address is pushed to Vercel
# (NEXT_PUBLIC_API_URL) and production is redeployed automatically.
set -euo pipefail

cd "$(dirname "$0")"
COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.tunnel.yml)

env_get() { { grep -E "^$1=" .env 2>/dev/null || true; } | head -1 | cut -d= -f2- | sed -e 's/^["'"'"']//' -e 's/["'"'"']$//'; }
env_set() {
  local key="$1" value="$2"
  if grep -qE "^${key}=" .env; then
    KEY="$key" VALUE="$value" python3 - <<'PY'
import os, re
k, v = os.environ["KEY"], os.environ["VALUE"]
p = ".env"
s = open(p).read()
s = re.sub(rf"^{re.escape(k)}=.*$", lambda _: f"{k}={v}", s, count=1, flags=re.M)
open(p, "w").write(s)
PY
  else
    printf '%s=%s\n' "$key" "$value" >> .env
  fi
}

mode() { [ -n "$(env_get TUNNEL_TOKEN)" ] && echo named || echo quick; }

# First run: a ready-to-use .env with fresh secrets. Keep this file; the encryption keys in it
# must not change once there is data.
make_env() {
  [ -f .env ] && return
  cat > .env <<EOF
# Created by local.sh on $(date -u +%F). Keep it: changing the keys below makes encrypted data unreadable.
NODE_ENV=production
# Filled in automatically from the tunnel addresses on each start (quick tunnel), or set
# them to your own domains when you use a named tunnel.
API_URL=
ADMIN_WEB_ORIGIN=
ADMIN_PUBLIC_URL=
OPS_WEB_ORIGIN=
# The customer web app (for example your Vercel URL).
WEB_URL=http://localhost:3000
CORS_ORIGIN=http://localhost:3000

# Uses the local MongoDB container. To use MongoDB Atlas instead, set LOCAL_MONGODB_URI.
MONGODB_URI=mongodb://mongo:27017/voxera?replicaSet=rs0

JWT_SECRET=$(openssl rand -hex 32)
INTERNAL_WORKER_SECRET=$(openssl rand -hex 32)
ENCRYPTION_KEYS={"1":"$(openssl rand -hex 32)"}
ENCRYPTION_ACTIVE_KEY_VERSION=1
VENDOR_SECRETS_KEY=$(openssl rand -hex 32)
STAFF_JWT_SECRET=$(openssl rand -hex 32)
STAFF_ENCRYPTION_KEY=$(openssl rand -hex 32)

# Named tunnel (stable addresses): paste the token from the Cloudflare dashboard.
TUNNEL_TOKEN=

# Optional: keep the Vercel web app pointed at the quick-tunnel API automatically.
VERCEL_TOKEN=
VERCEL_PROJECT=
VERCEL_TEAM=

SENTRY_DSN=
SENTRY_ENVIRONMENT=local
ALERT_SLACK_WEBHOOK_URL=
EOF
  chmod 600 .env
  echo "Created deploy/vm/.env with new secrets. Back it up somewhere safe."
}

quick_url() {
  "${COMPOSE[@]}" --profile quick logs --no-log-prefix "tunnel-$1" 2>/dev/null \
    | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -1 || true
}

wait_healthy() {
  for _ in $(seq 1 90); do
    local ok=0
    for svc in api admin ops; do
      [ "$("${COMPOSE[@]}" ps --format '{{.Health}}' "$svc" 2>/dev/null)" = "healthy" ] && ok=$((ok + 1))
    done
    [ "$ok" = 3 ] && return 0
    sleep 2
  done
  echo "Services did not become healthy in 3 minutes:" >&2
  "${COMPOSE[@]}" ps >&2
  return 1
}

cmd_up() {
  docker info >/dev/null 2>&1 || { echo "Docker isn't running. Start Docker Desktop first." >&2; exit 1; }
  make_env
  local m; m=$(mode)
  echo "== Building and starting ($m tunnel)"
  "${COMPOSE[@]}" --profile "$m" build api
  "${COMPOSE[@]}" --profile "$m" up -d
  wait_healthy
  if [ "$m" = quick ]; then
    # Cloudflare deletes a quick tunnel after its connection has been gone a while (the
    # computer slept or went offline); the container keeps running but the address is dead.
    local current; current=$(quick_url api)  # empty if the tunnel hasn't printed one yet
    if [ -n "$current" ] && ! curl -fsS --max-time 15 "$current/health/live" >/dev/null 2>&1; then
      echo "== The tunnel addresses stopped working; getting new ones"
      "${COMPOSE[@]}" --profile quick up -d --force-recreate tunnel-api tunnel-admin tunnel-ops
      sleep 5
    fi
    echo "== Waiting for the tunnel addresses"
    local api="" admin="" ops=""
    for _ in $(seq 1 45); do
      api=$(quick_url api); admin=$(quick_url admin); ops=$(quick_url ops)
      [ -n "$api" ] && [ -n "$admin" ] && [ -n "$ops" ] && break
      sleep 2
    done
    if [ -z "$api" ] || [ -z "$admin" ] || [ -z "$ops" ]; then
      echo "Couldn't read the tunnel addresses; check: bash deploy/vm/local.sh logs tunnel-api" >&2
      exit 1
    fi
    if [ "$(env_get API_URL)" != "$api" ] || [ "$(env_get ADMIN_PUBLIC_URL)" != "$admin" ]; then
      env_set API_URL "$api"
      env_set ADMIN_WEB_ORIGIN "$admin"
      env_set ADMIN_PUBLIC_URL "$admin"
      env_set OPS_WEB_ORIGIN "$ops"
      echo "== Restarting with the new addresses"
      "${COMPOSE[@]}" --profile "$m" up -d api worker admin ops
      wait_healthy
      vercel_sync "$api" || echo "Vercel wasn't updated; run: bash deploy/vm/local.sh vercel-sync" >&2
    fi
  fi
  cmd_urls
  echo
  echo "Keep this computer awake and Docker running, or the backend goes offline."
  echo "On a Mac: bash deploy/vm/local.sh keepawake"
}

# Push the API address to Vercel and redeploy, when a token is configured.
vercel_sync() {
  local url="$1"
  if [ -z "$(env_get VERCEL_TOKEN)" ] || [ -z "$(env_get VERCEL_PROJECT)" ]; then
    echo "(Set VERCEL_TOKEN and VERCEL_PROJECT in deploy/vm/.env to update Vercel automatically.)"
    return 0
  fi
  echo "== Updating Vercel and redeploying the web app"
  VERCEL_TOKEN="$(env_get VERCEL_TOKEN)" VERCEL_PROJECT="$(env_get VERCEL_PROJECT)" VERCEL_TEAM="$(env_get VERCEL_TEAM)" \
    node vercel-sync.mjs "$url" --no-wait
}

# Cheap health check for the watcher: does the public API answer?
# Runs the full "up" (which recovers tunnels and syncs Vercel) only when something is wrong.
cmd_check() {
  if ! docker info >/dev/null 2>&1; then
    command -v open >/dev/null && open -ga Docker
    for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 3; done
    docker info >/dev/null 2>&1 || { echo "$(date -u +%FT%TZ) Docker isn't running"; exit 1; }
  fi
  local url=""
  if [ "$(mode)" = quick ]; then url=$(quick_url api); else url=$(env_get API_URL); fi
  if [ -n "$url" ] && curl -fsS --max-time 15 "$url/health/live" >/dev/null 2>&1; then
    echo "$(date -u +%FT%TZ) ok $url"
    return 0
  fi
  echo "$(date -u +%FT%TZ) API not reachable at ${url:-<none>}; recovering"
  cmd_up
}

PLIST="$HOME/Library/LaunchAgents/com.voxera.local-backend.plist"
cmd_watch_install() {
  [ "$(uname)" = Darwin ] || { echo "watch-install is macOS-only; use cron: */5 * * * * bash $(pwd)/local.sh check" >&2; exit 1; }
  mkdir -p "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"
  cat > "$PLIST" <<PLISTEOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.voxera.local-backend</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$(pwd)/local.sh</string><string>check</string></array>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>$PATH</string></dict>
  <key>StartInterval</key><integer>300</integer>
  <key>RunAtLoad</key><true/>
  <key>StandardOutPath</key><string>$HOME/Library/Logs/voxera-local-backend.log</string>
  <key>StandardErrorPath</key><string>$HOME/Library/Logs/voxera-local-backend.log</string>
</dict>
</plist>
PLISTEOF
  launchctl unload "$PLIST" 2>/dev/null || true
  launchctl load "$PLIST"
  echo "Watching: every 5 minutes (and after wake) the backend is checked and recovered if needed."
  echo "Log: ~/Library/Logs/voxera-local-backend.log   Stop: bash deploy/vm/local.sh watch-remove"
}
cmd_watch_remove() {
  if [ -f "$PLIST" ]; then launchctl unload "$PLIST" 2>/dev/null || true; rm -f "$PLIST"; fi
  echo "Watcher removed."
}

cmd_urls() {
  if [ "$(mode)" = quick ]; then
    echo "API:   $(quick_url api)"
    echo "Admin: $(quick_url admin)"
    echo "Ops:   $(quick_url ops)"
    echo "(Quick-tunnel addresses change on every restart. Set NEXT_PUBLIC_API_URL on Vercel to the API address.)"
  else
    echo "API:   $(env_get API_URL)"
    echo "Admin: $(env_get ADMIN_PUBLIC_URL)"
    echo "Ops:   $(env_get OPS_WEB_ORIGIN)"
  fi
}

cmd_keepawake() {
  if ! command -v caffeinate >/dev/null; then
    echo "caffeinate is macOS-only. On other systems, turn off sleep in the power settings." >&2
    exit 1
  fi
  if [ -f .keepawake.pid ] && kill -0 "$(cat .keepawake.pid)" 2>/dev/null; then
    echo "Already keeping this Mac awake (pid $(cat .keepawake.pid)). Stop: bash deploy/vm/local.sh down"
    return
  fi
  # -s: no system sleep while on power. The display can still turn off.
  nohup caffeinate -s >/dev/null 2>&1 &
  echo $! > .keepawake.pid
  echo "Keeping this Mac awake while it's plugged in (pid $!)."
}

case "${1:-}" in
  up) cmd_up ;;
  urls) cmd_urls ;;
  status) "${COMPOSE[@]}" --profile "$(mode)" ps ;;
  logs) shift; "${COMPOSE[@]}" --profile quick --profile named logs -f --tail 100 "$@" ;;
  down)
    "${COMPOSE[@]}" --profile quick --profile named down
    if [ -f .keepawake.pid ]; then kill "$(cat .keepawake.pid)" 2>/dev/null || true; rm -f .keepawake.pid; fi
    ;;
  keepawake) cmd_keepawake ;;
  check) cmd_check ;;
  watch-install) cmd_watch_install ;;
  watch-remove) cmd_watch_remove ;;
  vercel-sync)
    if [ "$(mode)" = quick ]; then u=$(quick_url api); else u=$(env_get API_URL); fi
    [ -n "$u" ] || { echo "No API address yet; run: bash deploy/vm/local.sh up" >&2; exit 1; }
    vercel_sync "$u"
    ;;
  backup)
    DEST="${BACKUP_DIR:-$HOME/voxera-backups}"; mkdir -p "$DEST"
    FILE="voxera-local-$(date -u +%Y%m%dT%H%M%SZ).archive.gz"
    "${COMPOSE[@]}" exec -T mongo mongodump --gzip --archive --quiet > "$DEST/$FILE"
    echo "Saved $DEST/$FILE"
    find "$DEST" -name 'voxera-local-*.archive.gz' -mtime +"${KEEP_DAYS:-7}" -delete
    ;;
  *) sed -n '2,18p' "$0"; exit 1 ;;
esac
