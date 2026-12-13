#!/usr/bin/env bash
# Nightly MongoDB dump to the server's disk, kept for 7 days. The free Atlas cluster (M0) has
# no backups of its own, so this is the only copy. A daily dump means up to 24 hours of data
# can be lost, which is below the continuity policy's 15-minute target: move to a paid Atlas
# cluster with continuous backup before taking paying customers.
#
# Copy the dumps somewhere off the server too (for example Oracle Object Storage, also free).
set -euo pipefail

cd "$(dirname "$0")"
KEEP_DAYS="${KEEP_DAYS:-7}"
DEST="${BACKUP_DIR:-$HOME/voxera-backups}"
mkdir -p "$DEST"

MONGODB_URI="$(grep -E '^MONGODB_URI=' .env | head -1 | cut -d= -f2- | sed -e 's/^["'"'"']//' -e 's/["'"'"']$//')"
export MONGODB_URI
if [ -z "$MONGODB_URI" ]; then
  echo "MONGODB_URI is empty in deploy/vm/.env" >&2
  exit 1
fi

FILE="$DEST/voxera-$(date -u +%Y%m%dT%H%M%SZ).archive.gz"
# Run mongodump from the official image so nothing extra is installed on the server.
# The URI goes in as an environment variable, which keeps it out of the docker command line.
docker run --rm -e MONGODB_URI -e OUT="/backup/$(basename "$FILE")" -v "$DEST:/backup" mongo:7 \
  sh -c 'mongodump --uri="$MONGODB_URI" --gzip --archive="$OUT" --quiet'
echo "$(date -u +%FT%TZ) saved $(basename "$FILE") ($(du -h "$FILE" | cut -f1))"

find "$DEST" -name 'voxera-*.archive.gz' -mtime +"$KEEP_DAYS" -delete
